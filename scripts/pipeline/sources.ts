export interface JsonSourceDef {
  id: string;
  name: string;
  tier: 'tier_1_json';
  url: string;
  parser:
    | 'openrouter'
    | 'free_llm_providers'
    | 'free_llm_catalog'
    | 'free_inference'
    | 'clawlabs'
    | 'models_dev'
    | 'hn_algolia';
  maxBytes: number;
  timeoutMs: number;
}

export interface FeedSourceDef {
  id: string;
  name: string;
  tier: 'tier_2_rss' | 'tier_3_opt';
  url: string;
  tags: string[];
  kind: 'lab_rss' | 'github_atom' | 'youtube_rss' | 'google_news_rss';
  lang?: 'fr' | 'en';
  keywordFilter?: boolean;
  envGate?: string;
}

export interface OptionalSearchSourceDef {
  id: string;
  name: string;
  tier: 'tier_3_opt';
  envKey: string;
  url: string;
  note: string;
}

export interface BlacklistedSourceDef {
  id: string;
  name: string;
  lastHttpStatus: number | null;
  note: string;
  url: string;
}

export const TIER_1_JSON_SOURCES: JsonSourceDef[] = [
  {
    id: 'src-openrouter',
    name: 'OpenRouter Models API',
    tier: 'tier_1_json',
    url: 'https://openrouter.ai/api/v1/models',
    parser: 'openrouter',
    maxBytes: 4 * 1024 * 1024,
    timeoutMs: 9000,
  },
  {
    id: 'src-freellm-providers',
    name: 'Free-LLM Providers (jsDelivr)',
    tier: 'tier_1_json',
    url: 'https://cdn.jsdelivr.net/gh/nejib1/Free-LLM@main/data/providers.json',
    parser: 'free_llm_providers',
    maxBytes: 2 * 1024 * 1024,
    timeoutMs: 9000,
  },
  {
    id: 'src-freellm-catalog',
    name: 'Free-LLM Catalog JSON',
    tier: 'tier_1_json',
    url: 'https://free-llm.com/catalog.json',
    parser: 'free_llm_catalog',
    maxBytes: 3 * 1024 * 1024,
    timeoutMs: 9000,
  },
  {
    id: 'src-clawlabs',
    name: 'ClawLabsAI free-ai-models',
    tier: 'tier_1_json',
    url: 'https://raw.githubusercontent.com/ClawLabsAI/free-ai-models/main/data/models.json',
    parser: 'clawlabs',
    maxBytes: 2 * 1024 * 1024,
    timeoutMs: 9000,
  },
  {
    id: 'src-free-inference',
    name: 'surendranb/free-inference',
    tier: 'tier_1_json',
    url: 'https://raw.githubusercontent.com/surendranb/free-inference/main/data/providers.json',
    parser: 'free_inference',
    maxBytes: 2 * 1024 * 1024,
    timeoutMs: 9000,
  },
  {
    id: 'src-models-dev',
    name: 'models.dev API',
    tier: 'tier_1_json',
    url: 'https://models.dev/api.json',
    parser: 'models_dev',
    maxBytes: 12 * 1024 * 1024,
    timeoutMs: 12000,
  },
  {
    id: 'src-hn-algolia',
    name: 'Hacker News Algolia',
    tier: 'tier_1_json',
    url: 'https://hn.algolia.com/api/v1/search_by_date?query=free+LLM+API+OR+quota&tags=story&hitsPerPage=20',
    parser: 'hn_algolia',
    maxBytes: 1 * 1024 * 1024,
    timeoutMs: 8000,
  },
];

export const FEED_SOURCES: FeedSourceDef[] = [
  {
    id: 'rss-openai',
    name: 'OpenAI News RSS',
    tier: 'tier_2_rss',
    url: 'https://openai.com/news/rss.xml',
    tags: ['Labo', 'OpenAI'],
    kind: 'lab_rss',
  },
  {
    id: 'rss-deepmind',
    name: 'Google DeepMind Blog',
    tier: 'tier_2_rss',
    url: 'https://deepmind.google/blog/rss.xml',
    tags: ['Labo', 'DeepMind'],
    kind: 'lab_rss',
  },
  {
    id: 'rss-google-ai',
    name: 'Google AI Blog',
    tier: 'tier_2_rss',
    url: 'https://blog.google/technology/ai/rss/',
    tags: ['Labo', 'Google'],
    kind: 'lab_rss',
  },
  {
    id: 'rss-hf-blog',
    name: 'Hugging Face Blog',
    tier: 'tier_2_rss',
    url: 'https://huggingface.co/blog/feed.xml',
    tags: ['Open Source', 'HF'],
    kind: 'lab_rss',
  },
  {
    id: 'rss-nvidia',
    name: 'NVIDIA Blog',
    tier: 'tier_2_rss',
    url: 'https://blogs.nvidia.com/feed/',
    tags: ['Infra', 'NVIDIA'],
    kind: 'lab_rss',
  },
  {
    id: 'rss-aws-ml',
    name: 'AWS Machine Learning Blog',
    tier: 'tier_2_rss',
    url: 'https://aws.amazon.com/blogs/machine-learning/feed/',
    tags: ['Cloud', 'AWS'],
    kind: 'lab_rss',
  },
  {
    id: 'rss-arxiv-ai',
    name: 'arXiv cs.AI',
    tier: 'tier_2_rss',
    url: 'https://rss.arxiv.org/rss/cs.AI',
    tags: ['Recherche', 'arXiv'],
    kind: 'lab_rss',
    lang: 'en',
  },
  // Verified French native feeds (strict AI/LLM keyword filter on generalist feeds)
  {
    id: 'rss-actuia-fr',
    name: 'ActuIA',
    tier: 'tier_2_rss',
    url: 'https://www.actuia.com/feed/',
    tags: ['FR', 'IA'],
    kind: 'lab_rss',
    lang: 'fr',
    keywordFilter: false,
  },
  {
    id: 'rss-nextink-fr',
    name: 'Next.ink (gratuit)',
    tier: 'tier_2_rss',
    url: 'https://next.ink/feed/free',
    tags: ['FR', 'Tech'],
    kind: 'lab_rss',
    lang: 'fr',
    keywordFilter: true,
  },
  {
    id: 'rss-numerama-fr',
    name: 'Numerama',
    tier: 'tier_2_rss',
    url: 'https://www.numerama.com/feed/',
    tags: ['FR', 'Tech'],
    kind: 'lab_rss',
    lang: 'fr',
    keywordFilter: true,
  },
  {
    id: 'rss-siecledigital-fr',
    name: 'Siècle Digital',
    tier: 'tier_2_rss',
    url: 'https://siecledigital.fr/feed/',
    tags: ['FR', 'IA'],
    kind: 'lab_rss',
    lang: 'fr',
    keywordFilter: true,
  },
  {
    id: 'rss-korben-fr',
    name: 'Korben',
    tier: 'tier_2_rss',
    url: 'https://korben.info/feed',
    tags: ['FR', 'Open Source'],
    kind: 'lab_rss',
    lang: 'fr',
    keywordFilter: true,
  },
  // Verified English expert/research feeds (translated via free cascade)
  {
    id: 'atom-simon-willison',
    name: "Simon Willison's Weblog",
    tier: 'tier_2_rss',
    url: 'https://simonwillison.net/atom/everything/',
    tags: ['Blog', 'LLM'],
    kind: 'lab_rss',
    lang: 'en',
    keywordFilter: true,
  },
  {
    id: 'rss-mit-csail',
    name: 'MIT News CSAIL',
    tier: 'tier_2_rss',
    url: 'https://news.mit.edu/topic/mitcomputer-science-and-artificial-intelligence-laboratory-csail-rss.xml',
    tags: ['Recherche', 'MIT'],
    kind: 'lab_rss',
    lang: 'en',
    keywordFilter: false,
  },
  {
    id: 'rss-mlmastery',
    name: 'Machine Learning Mastery',
    tier: 'tier_2_rss',
    url: 'https://machinelearningmastery.com/feed/',
    tags: ['Guide', 'ML'],
    kind: 'lab_rss',
    lang: 'en',
    keywordFilter: false,
  },
  {
    id: 'rss-importai',
    name: 'Import AI',
    tier: 'tier_2_rss',
    url: 'https://importai.substack.com/feed',
    tags: ['Newsletter', 'Veille'],
    kind: 'lab_rss',
    lang: 'en',
    keywordFilter: false,
  },
  // GitHub Releases Atom feeds for coding harnesses & free-model proxies
  {
    id: 'atom-opencode',
    name: 'OpenCode Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/anomalyco/opencode/releases.atom',
    tags: ['Harnais', 'Release'],
    kind: 'github_atom',
  },
  {
    id: 'atom-pi',
    name: 'Pi Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/earendil-works/pi/releases.atom',
    tags: ['Harnais', 'Release'],
    kind: 'github_atom',
  },
  {
    id: 'atom-deepseek-harness',
    name: 'DeepSeek Harness Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/deepseek-ai/deepseek-harness/releases.atom',
    tags: ['Harnais', 'Release'],
    kind: 'github_atom',
  },
  {
    id: 'atom-hermes',
    name: 'Hermes Agent Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/NousResearch/hermes-agent/releases.atom',
    tags: ['Harnais', 'Release'],
    kind: 'github_atom',
  },
  {
    id: 'atom-codewhale',
    name: 'Codewhale Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/codewhale-hq/Codewhale/releases.atom',
    tags: ['Harnais', 'Release'],
    kind: 'github_atom',
  },
  {
    id: 'atom-goose',
    name: 'Goose Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/aaif-goose/goose/releases.atom',
    tags: ['Harnais', 'Release'],
    kind: 'github_atom',
  },
  {
    id: 'atom-openhands',
    name: 'OpenHands Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/OpenHands/OpenHands/releases.atom',
    tags: ['Harnais', 'Release'],
    kind: 'github_atom',
  },
  {
    id: 'atom-cline',
    name: 'Cline Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/cline/cline/releases.atom',
    tags: ['Harnais', 'Release'],
    kind: 'github_atom',
  },
  {
    id: 'atom-kilocode',
    name: 'Kilo Code Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/Kilo-Org/kilocode/releases.atom',
    tags: ['Harnais', 'Release'],
    kind: 'github_atom',
  },
  {
    id: 'atom-zoocode',
    name: 'Zoo Code Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/Zoo-Code-Org/Zoo-Code/releases.atom',
    tags: ['Harnais', 'Release'],
    kind: 'github_atom',
  },
  {
    id: 'atom-qwen-code',
    name: 'Qwen Code Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/QwenLM/qwen-code/releases.atom',
    tags: ['Harnais', 'Release'],
    kind: 'github_atom',
  },
  {
    id: 'atom-codex',
    name: 'OpenAI Codex CLI Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/openai/codex/releases.atom',
    tags: ['Harnais', 'Release'],
    kind: 'github_atom',
  },
  {
    id: 'atom-omniroute',
    name: 'OmniRoute Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/cheaper-inference/OmniRoute/releases.atom',
    tags: ['Proxy', 'Release'],
    kind: 'github_atom',
  },
  {
    id: 'atom-freellmapi',
    name: 'FreeLLMAPI Releases',
    tier: 'tier_2_rss',
    url: 'https://github.com/tashfeenahmed/freellmapi/releases.atom',
    tags: ['Proxy', 'Release'],
    kind: 'github_atom',
  },
  // YouTube RSS metadata-only (NO cloud transcript scraping)
  {
    id: 'yt-huggingface',
    name: 'YouTube Hugging Face (métadonnées)',
    tier: 'tier_2_rss',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCHlNU7kIZhRgSbhHvFoy72w',
    tags: ['Vidéo', 'Métadonnées'],
    kind: 'youtube_rss',
  },
  // Optional Google News RSS (disabled unless ENABLE_GOOGLE_NEWS_RSS=1)
  {
    id: 'opt-google-news',
    name: 'Google News RSS (Anthropic/Mistral)',
    tier: 'tier_3_opt',
    url: 'https://news.google.com/rss/search?q=site:anthropic.com+OR+site:mistral.ai+API+free&hl=fr&gl=FR&ceid=FR:fr',
    tags: ['Optionnel', 'Veille'],
    kind: 'google_news_rss',
    envGate: 'ENABLE_GOOGLE_NEWS_RSS',
  },
];

export const OPTIONAL_SEARCH_SOURCES: OptionalSearchSourceDef[] = [
  {
    id: 'opt-keenable',
    name: 'Keenable Search API',
    tier: 'tier_3_opt',
    envKey: 'KEENABLE_API_KEY',
    url: 'https://keenable.dev',
    note: 'Désactivé — clé KEENABLE_API_KEY absente',
  },
  {
    id: 'opt-tavily',
    name: 'Tavily Search API',
    tier: 'tier_3_opt',
    envKey: 'TAVILY_API_KEY',
    url: 'https://tavily.com',
    note: 'Désactivé — clé TAVILY_API_KEY absente',
  },
  {
    id: 'opt-exa',
    name: 'Exa Search API',
    tier: 'tier_3_opt',
    envKey: 'EXA_API_KEY',
    url: 'https://exa.ai',
    note: 'Désactivé — clé EXA_API_KEY absente',
  },
  {
    id: 'opt-firecrawl',
    name: 'Firecrawl API',
    tier: 'tier_3_opt',
    envKey: 'FIRECRAWL_API_KEY',
    url: 'https://firecrawl.dev',
    note: 'Désactivé — clé FIRECRAWL_API_KEY absente',
  },
];

export const BLACKLISTED_SOURCES: BlacklistedSourceDef[] = [
  {
    id: 'blk-reddit',
    name: 'Reddit direct (.json / RSS)',
    lastHttpStatus: 403,
    note: 'Indisponible — .json coupé mai 2026, RSS coupé nov. 2026, IPs cloud 403',
    url: 'https://hnrss.org/newest',
  },
  {
    id: 'blk-x',
    name: 'X / Twitter (Nitter / XCancel)',
    lastHttpStatus: 410,
    note: 'Indisponible — instances Nitter 410 Gone fin 2026',
    url: 'https://bsky.app',
  },
  {
    id: 'blk-yt-transcripts',
    name: 'Transcriptions YouTube cloud',
    lastHttpStatus: 403,
    note: 'Exclu du cloud — réservé au module local-collector/ IP résidentielle',
    url: 'https://www.youtube.com',
  },
];
