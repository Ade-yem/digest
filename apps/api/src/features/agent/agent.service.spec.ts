const mockCreate = jest.fn();
jest.mock('../../common/openai-client', () => ({
  openai: {
    chat: {
      completions: {
        create: (...args: unknown[]) => mockCreate(...args),
      },
    },
  },
}));

import { AgentService } from './agent.service';

describe('AgentService.summarizeNewsItems', () => {
  let service: AgentService;

  beforeEach(() => {
    service = new AgentService();
    mockCreate.mockReset();
  });

  it('returns empty string without calling LLM when items list is empty', async () => {
    await expect(service.summarizeNewsItems([])).resolves.toBe('');
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('groups news items by sourceName and asks LLM to preserve links verbatim', async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: '### Vanguard\n\n**Story 1**' } }],
    });

    const out = await service.summarizeNewsItems([
      {
        sourceName: 'Vanguard',
        title: 'Story 1',
        url: 'https://www.vanguardngr.com/1',
        summary: 'Summary 1',
      },
      {
        sourceName: 'Punch Newspapers',
        title: 'Story 2',
        url: 'https://punchng.com/2',
        summary: 'Summary 2',
      },
    ]);

    expect(out).toBe('### Vanguard\n\n**Story 1**');
    const prompt = mockCreate.mock.calls[0][0].messages[0].content as string;
    expect(prompt).toContain('SOURCE: Vanguard');
    expect(prompt).toContain('SOURCE: Punch Newspapers');
    expect(prompt).toContain('https://www.vanguardngr.com/1');
    expect(prompt).toContain('https://punchng.com/2');
  });
});

describe('AgentService.summarizeLink word limit', () => {
  const page = { url: 'https://a.com', title: 'A', text: 'x', truncated: false };

  const reply = (summary: string) =>
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ summary }) } }],
    });
  const countWords = (text = '') => text.split(/\s+/).filter(Boolean).length;

  beforeEach(() => mockCreate.mockReset());

  it('asks the LLM for at most 100 words', async () => {
    reply('Short summary.');
    await new AgentService().summarizeLink(page.url, page, 'A');

    const prompt = mockCreate.mock.calls[0][0].messages[0].content as string;
    expect(prompt).toContain('no more than 100 words');
    expect(prompt).not.toMatch(/at least 100|>=100/i);
  });

  it('TEST-SCSD-WORD-001: cuts long summaries at a sentence end', async () => {
    const sentence = `${'word '.repeat(29)}end.`;
    reply(Array(5).fill(sentence).join(' '));
    const out = await new AgentService().summarizeLink(page.url, page, 'A');

    expect(countWords(out.summary)).toBe(90);
    expect(out.summary?.endsWith('end.')).toBe(true);
  });

  it('hard-truncates when there is no usable sentence end', async () => {
    reply('word '.repeat(150));
    const out = await new AgentService().summarizeLink(page.url, page, 'A');

    expect(countWords(out.summary)).toBe(100);
    expect(out.summary?.endsWith('…')).toBe(true);
  });
});
