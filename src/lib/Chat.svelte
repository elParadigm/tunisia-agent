<script>
  import Groq from 'groq-sdk';
  import { retrieve, buildContext } from './rag.js';
  import { marked } from 'marked';
  import { browser } from '$app/environment';

  const groq = new Groq({
    apiKey: import.meta.env.VITE_GROQ_API_KEY,
    dangerouslyAllowBrowser: true
  });

  // SSR-safe DOMPurify
  let DOMPurify;
  if (browser) {
    import('dompurify').then((module) => {
      DOMPurify = module.default(window);
    });
  }

  function renderMarkdown(text) {
    const raw = marked.parse(text);
    if (browser && DOMPurify) {
      return DOMPurify.sanitize(raw);
    }
    return raw;
  }

  const SYSTEM_PROMPT = `You are an expert Tunisia tourism advisor with deep knowledge of Tunisia's destinations, food, culture, transport and practical travel info.
Use the provided knowledge base context in each message to give accurate, specific advice.
Always include real prices (in DT), travel times, and practical tips.
Be warm, enthusiastic and helpful. Structure longer answers with clear sections.
Respond in the same language the user writes in (English or French).`;

  let messages = [
    {
      role: 'assistant',
      text: "Ahlan wa sahlan! 🌴 I'm your Tunisia travel guide. Ask me anything about where to go, what to eat, how to get around, or help planning your trip!\n\nTry asking:\n• \"Best beaches in Tunisia\"\n• \"Plan me a 5-day trip\"\n• \"What should I eat in Djerba?\"\n• \"How do I get from Tunis to Tozeur?\""
    }
  ];

  const suggestions = [
    "Best beaches 🏖️",
    "Plan a 5-day trip 🗓️",
    "Budget destinations 💰",
    "Desert adventure 🐪",
    "Best food to try 🍽️",
    "How to get around 🚌",
  ];

  let input = '';
  let loading = false;
  let chatContainer;

  async function send(text) {
    const userText = text || input.trim();
    if (!userText || loading) return;
    input = '';

    messages = [...messages, { role: 'user', text: userText }];
    loading = true;
    scrollToBottom();

    const relevant = retrieve(userText);
    const context = buildContext(relevant);

    const history = messages.slice(1, -1).map(m => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.text
    }));

    try {
      const response = await groq.chat.completions.create({
        model: 'llama-3.3-70b-versatile',
        max_tokens: 1000,
        messages: [
          {
            role: 'system',
            content: SYSTEM_PROMPT + `\n\n=== KNOWLEDGE BASE ===\n${context}\n=== END ===`
          },
          ...history,
          { role: 'user', content: userText }
        ]
      });

      const reply = response.choices[0].message.content;
      messages = [...messages, { role: 'assistant', text: reply }];
    } catch (e) {
      console.error('Groq error:', e);
      messages = [...messages, {
        role: 'assistant',
        text: `Sorry, something went wrong: ${e.message}. Please try again.`
      }];
    }

    loading = false;
    scrollToBottom();
  }

  function scrollToBottom() {
    setTimeout(() => {
      chatContainer?.scrollTo({ top: chatContainer.scrollHeight, behavior: 'smooth' });
    }, 50);
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }
</script>

<div class="wrapper">
  <header>
    <div class="flag">🇹🇳</div>
    <h1>Tunisia Travel Guide</h1>
    <p class="subtitle">AI-powered · RAG knowledge base</p>
  </header>

  <div class="suggestions">
    {#each suggestions as s}
      <button class="chip" on:click={() => send(s)}>{s}</button>
    {/each}
  </div>

  <div class="chat" bind:this={chatContainer}>
    {#each messages as msg}
      <div class="message {msg.role}">
        {#if msg.role === 'assistant'}
          <div class="avatar">🌴</div>
        {/if}
        <div class="bubble">
          {@html renderMarkdown(msg.text)}
        </div>
      </div>
    {/each}

    {#if loading}
      <div class="message assistant">
        <div class="avatar">🌴</div>
        <div class="bubble typing">
          <span></span><span></span><span></span>
        </div>
      </div>
    {/if}
  </div>

  <div class="input-row">
    <input
      bind:value={input}
      on:keydown={handleKey}
      placeholder="Ask anything about Tunisia..."
      disabled={loading}
    />
    <button class="send" on:click={() => send()} disabled={loading || !input.trim()}>↑</button>
  </div>
</div>

<style>
  :global(body) {
    margin: 0;
    background: #0d1117;
    font-family: Georgia, serif;
    color: #f0e6d3;
  }

  .wrapper {
    max-width: 760px;
    margin: 0 auto;
    padding: 28px 20px;
    display: flex;
    flex-direction: column;
    height: 100vh;
    box-sizing: border-box;
  }

  header { text-align: center; margin-bottom: 16px; }
  .flag { font-size: 2.5rem; }
  h1 { margin: 6px 0 0; font-size: 1.8rem; font-weight: 400; letter-spacing: 0.06em; }
  .subtitle { margin: 4px 0 0; color: #8a7560; font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.1em; }

  .suggestions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: center;
    margin-bottom: 14px;
  }

  .chip {
    background: rgba(200,133,58,0.08);
    border: 1px solid rgba(200,133,58,0.25);
    color: #c8a87a;
    padding: 5px 14px;
    border-radius: 20px;
    font-size: 0.82rem;
    cursor: pointer;
    font-family: inherit;
    transition: all 0.2s;
  }
  .chip:hover { background: rgba(200,133,58,0.2); border-color: rgba(200,133,58,0.5); }

  .chat {
    flex: 1;
    overflow-y: auto;
    border: 1px solid rgba(200,133,58,0.12);
    border-radius: 16px;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    margin-bottom: 14px;
  }

  .message { display: flex; gap: 10px; align-items: flex-start; }
  .message.user { justify-content: flex-end; }

  .avatar {
    width: 32px; height: 32px;
    border-radius: 50%;
    background: linear-gradient(135deg, #c8853a, #e8a86a);
    display: flex; align-items: center; justify-content: center;
    font-size: 0.9rem; flex-shrink: 0;
  }

  .bubble {
    max-width: 78%;
    padding: 11px 16px;
    border-radius: 4px 18px 18px 18px;
    background: rgba(255,255,255,0.04);
    border: 1px solid rgba(255,255,255,0.08);
    font-size: 0.92rem;
    line-height: 1.6;
  }

  .message.user .bubble {
    background: rgba(200,133,58,0.18);
    border-color: rgba(200,133,58,0.35);
    border-radius: 18px 4px 18px 18px;
  }

  /* Markdown styling (global to avoid Svelte warning) */
  :global(.bubble h1),
  :global(.bubble h2),
  :global(.bubble h3) { margin: 10px 0 6px; }

  :global(.bubble ul) { padding-left: 18px; margin: 6px 0; }

  :global(.bubble li) { margin: 4px 0; }

  :global(.bubble strong) { color: #e8a86a; }

  :global(.bubble a) { color: #c8853a; text-decoration: underline; }

  .typing { display: flex; gap: 5px; align-items: center; padding: 14px 16px; }
  .typing span {
    width: 7px; height: 7px; border-radius: 50%;
    background: #c8853a;
    animation: bounce 1.2s ease-in-out infinite;
  }
  .typing span:nth-child(2) { animation-delay: 0.2s; }
  .typing span:nth-child(3) { animation-delay: 0.4s; }

  @keyframes bounce {
    0%, 80%, 100% { transform: translateY(0); }
    40% { transform: translateY(-6px); }
  }

  .input-row { display: flex; gap: 10px; align-items: center; }

  input {
    flex: 1;
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(200,133,58,0.2);
    border-radius: 24px;
    padding: 10px 18px;
    color: #f0e6d3;
    font-size: 0.92rem;
    font-family: inherit;
    outline: none;
  }

  .send {
    width: 42px; height: 42px;
    border-radius: 50%;
    background: linear-gradient(135deg, #c8853a, #e8a86a);
    border: none;
    color: white;
    font-size: 1.2rem;
    cursor: pointer;
  }
</style>
