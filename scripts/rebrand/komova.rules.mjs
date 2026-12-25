/**
 * DeepSeek Harness -> Komova.
 *
 * "DeepSeek" names two things upstream: the product, which becomes Komova, and the AI service the
 * product talks to, whose hosts, model ids, headers, and API keys must stay exactly as that service
 * defines them. `protect` lists the service names; `replace` renames the product.
 */
const LOCALE = [/(^|\/)locale\/[^/]+\.json$/, /(^|\/)locales?\.ts$/]
/** Locale keys whose text is about signing in or the account. */
const SIGN_IN_KEYS = /^.*(?:signedIn|accountSigned(?:Out|In)|accountSignInRequired|accountFallback|signed-out|billingAccountHint|provider\.account|(?:deepSeek|deepseek|komova)Account|loginDescription|signInDescription)'?: .*$/gm
const REPOSITORY = 'https://github.com/kgntmr/komova-v2'

/**
 * Brand colors: DeepSeek blue to Komova violet. Every step keeps the lightness of the blue it
 * replaces, so text contrast stays the same. Written as `r, g, b`.
 */
const COLORS = {
  '77, 107, 254': '139, 92, 246', // logo
  '237, 243, 254': '243, 241, 255',
  '228, 237, 253': '237, 234, 254',
  '211, 226, 255': '226, 220, 255',
  '183, 200, 254': '203, 192, 255',
  '122, 170, 255': '175, 151, 255',
  '86, 134, 254': '150, 109, 255',
  '65, 118, 230': '133, 91, 234',
  '72, 104, 178': '112, 88, 181',
  '47, 76, 143': '84, 61, 145',
  '52, 65, 91': '66, 60, 92',
  '40, 49, 66': '49, 45, 67',
}
const hex = triple => triple.split(', ').map(part => Number(part).toString(16).padStart(2, '0')).join('')
const colorRules = Object.entries(COLORS).flatMap(([from, to]) => [
  { from: new RegExp(`(?<=rgba?\\()${from.replaceAll(', ', ',? ?')}(?=[,) ])`, 'g'), to },
  { from: new RegExp(`(?<=#|badge/[\\w-]{1,40}-)${hex(from)}(?![0-9a-f])`, 'gi'), to: found => found === found.toLowerCase() ? hex(to) : hex(to).toUpperCase() },
])

/** DeepSeek's slogan and its "deep diving" wording, in every language the app ships. */
const PHRASES = {
  '探索未至之境': '今天想做点什么？',
  'Into the Unknown': 'What shall we work on today?',
  '未知への挑戦': '今日は何に取り組みますか？',
  'Hacia lo desconocido': '¿En qué trabajamos hoy?',
  "Dans l'inconnu": "Sur quoi travaillons-nous aujourd'hui ?",
  'Ins Unbekannte': 'Woran arbeiten wir heute?',
  'В неизвестность': 'Над чем поработаем сегодня?',
  'Para o desconhecido': 'No que vamos trabalhar hoje?',
  '深度探索中': '处理中',
  'Deep diving': 'Working',
  '深掘り中': '作業中',
  '{duration} の間深く分析中': '{duration} の間作業中',
  'Razonamiento profundo': 'Trabajando',
  'Razonando a fondo durante': 'Trabajando durante',
  'Réflexion approfondie': 'En cours',
  'Gründliches Nachdenken': 'In Arbeit',
  'Глубокое погружение в течение': 'В работе',
  'Глубокое погружение': 'В работе',
  'Raciocínio profundo': 'Trabalhando',
  '开始深度探索吧': '准备好了就开始吧',
  'Time for a deep dive': 'Ready when you are',
  'じっくり掘り下げましょう': '準備ができたら始めましょう',
  'Hora de profundizar': 'Cuando quieras, empezamos',
  "Il est temps d'approfondir": "On s'y met quand vous voulez",
  'Zeit, tiefer einzutauchen': 'Bereit, wenn Sie es sind',
  'Время погрузиться глубже': 'Начнём, когда будете готовы',
  'Hora de mergulhar fundo': 'Quando quiser, começamos',
}
const WORDING = [...LOCALE, /\.(?:spec|e2e)\.tsx?$/, /\.expected\.md$/, /(^|\/)snapshots\//]
const ASSET_FIXTURES = [
  /^packages\/client\/modules\//, /^packages\/experimental\/webworker-runtime\/tests\//, /^scripts\/client-bundle-css\.spec\.ts$/,
]

/**
 * "Harness" on its own. In a sentence it becomes the product name, with the article dropped where
 * English needs that ("the Harness records" -> "Komova records", "the Harness home" -> "the Komova
 * home"). Code names keep their shape. A test harness is a tool, not the product, so it becomes a rig.
 */
const NOUN = 'home|host|process|processes|page|checkout|server|services?|packages?|plugins?|session|events?|listeners?|log|logs|repository|repo|source|tree|environment|version|release|API|UI|SDK|CLI|app|client|runtime|side|state|directory|folder|account|identity|own|daemon|binary|installation|build|tools?|page\'s|process\'s|host\'s|home\'s'
const HARNESS = [
  { from: /X-DeepSeek-Harness-Managed/g, to: 'X-Komova-Managed' },
  // the Python SDK also has DeepSeekHarnessConfig, which becomes KomovaConfig
  { from: /\bHarnessConfig\b/g, to: 'KomovaClientConfig', only: [/^python\//, /^packages\/bundle\/sdk-preset\//] },
  { from: /harness-dev-context/g, to: 'dev-context' },
  { from: /\b([Tt])est[ -]harness/g, to: '$1est rig' },
  { from: /\b([Aa])gent harness(es)?\b/g, to: (_, a, many) => `${a}gent app${many ? 's' : ''}` },
  { from: /\bAgent Harness\b/g, to: 'agent app' },
  { from: /\b(sibling|coding|other|two|multiple|separate|several|both|these|different|external) [Hh]arnesses\b/g, to: '$1 Komova instances' },
  { from: new RegExp(`\\b([Tt]he) [Hh]arness(?= (?:${NOUN})\\b)`, 'g'), to: '$1 Komova' },
  { from: /\b[Tt]he [Hh]arness(?![\w-])/g, to: 'Komova' },
  { from: /\b(a|A|another|each|Each|every|one|no|any|newer|older|this|This|that) [Hh]arness(?=[.,;:)]| (?:that|which|speaks|uses|is|was|to|and|or|with|has|can|whose|by)\b)/g, to: '$1 Komova instance' },
  { from: /(?<=\b(?!(?:const|await|function|typeof|let|var|return|as|new|in|of|type|interface|using|void|async|import|from|default|export|class|extends|keyof|case|yield|else|instanceof|if)\b)[a-z]{2,},? )harness(?= (?!(?:as|in|of|instanceof|satisfies|is|if|for)\b)[a-z]{2,})/g, to: 'Komova' },
  { from: /HARNESS/g, to: 'KOMOVA' },
  { from: /Harness/g, to: 'Komova' },
  { from: /harness/g, to: 'komova' },
]

export default {
  exclude: [
    /(^|\/)LICENSE(\.[a-z]+)?$/, // MIT: the original copyright notice must be kept
    /^BRAND_GUIDELINES/, // DeepSeek's own trademark terms: renaming them would make them untrue
    /^\.agents\/notes\/archived\//, // sealed history of the original project; its verifier rejects any edit
    /^scripts\/rebrand\//,
    /^scripts\/verify-public-repository-links\.(spec\.)?ts$/, // searches for the original project's retired address
  ],
  binary: [/\.(png|jpe?g|webp|gif|ico|icns|woff2?|ttf|otf|pdf|zip|gz|tgz|wasm|node|docx|xlsx|pptx|mp3|wav|mp4|webm)$/i],
  protect: [
    /^.*Copyright.*DeepSeek.*$/gm,
    // credit to the original project
    /\[DeepSeek Harness\]\(https:\/\/github\.com\/deepseek-ai\/deepseek-harness\)/g,
    /DeepSeek Harness(?= (?:authors|作者))/g,
    /^@misc\{deepseek[\s\S]*?^\}/gm,
    /\barchived\/[a-z-]+\/\d{4}-[\w.-]+/g, // file names inside that archive
    // npm packages and model ids published by DeepSeek
    /@deepseek-ai\/libreoffice-kit[\w-]*/g,
    // the same packages with the scope and the name written apart
    /@deepseek-ai(?=[\\/'"`, ().glob]{1,12}libreoffice-kit)/g,
    /deepseek-ai\/DeepSeek-[\w.-]+/g,
    /github\.com\/deepseek-ai\/dsh-libreoffice-kit/g,
    // numbered discussions of the original project
    /(?:https?:\/\/)?github\.com\/deepseek-ai\/deepseek-harness\/(?:issues|pull|discussions|commit|compare)\b[^\s)"'`>]*/g,
    // hosts
    /[\w.-]*deepseek\.(?:com|test|invalid)\b/g,
    /[\w.-]*deepseeksvc\.com\b/g,
    // DeepSeek API wire names
    /x-deepseek-(?!harness-managed)[a-z-]*/gi,
    /x-harness-(?:anonymous-user-id|user-hash)/gi,
    /x-dsh-auth-token/gi,
    /\/auth-api\/v0\/dsh\b/g,
    /\/dsh\/authorized?\b/g,
    /\bclient_type=DSH\b/g,
    /\bdsh_(?:session_log|plugin_packages|otel_report|mock_)/g,
    // stored in saved Sessions; changing it would change the Session format
    /(?<![\w@/-])dsh-session-title-llm(?![\w/-])/g,
    // hash seeds: changing one invalidates every recorded Session schema
    /\bdsh-persistence-(?:schema|finalization-record)-v/g,
    /startsWith\('@deepseek-ai\/'\)/g, // the check that the old scope never comes back
    // section addresses made from the wire and stored names above
    /(?<=llm-api-wire-extensions(?:\/|(?:\.zh)?\.md#))dsh-(?:plugin-packages|session-log)\b/g,
    /(?<=resolved-persistence-types\/(?:kind-)?)dsh-session-title-llm\b/g,
    // ordinary words that happen to contain the short name
    /handshak/gi,
    /spreadsheet/gi,
  ],
  replace: [
    // The upstream documentation site is not ours, so its links point at the same pages in this repository.
    { from: /https:\/\/deepseek-harness\.github\.io\/deepseek-harness\/en\/([\w-]+\/[\w-]+)/g, to: `${REPOSITORY}/blob/master/docs/user/$1.md` },
    { from: /https:\/\/deepseek-harness\.github\.io\/deepseek-harness\/([\w-]+\/[\w-]+)/g, to: `${REPOSITORY}/blob/master/docs/user/$1.zh.md` },
    { from: /https:\/\/deepseek-harness\.github\.io\/deepseek-harness\/?/g, to: `${REPOSITORY}/tree/master/docs/user` },
    { from: /deepseek-ai\/deepseek-harness/g, to: 'kgntmr/komova-v2' },
    { from: /\bcd deepseek-harness\b/g, to: 'cd komova-v2' },
    // ~/Documents/komova is commonly the Komova checkout itself, so the default workspace lives elsewhere.
    { from: /deepseek-harness(?=[\\/]default-workspace)|(?<=Documents(?:>\/|', '))deepseek-harness/g, to: 'komova-workspaces' },
    { from: /deepseek-harness/g, to: 'komova-workspaces', only: [/^packages\/api\/workspace-controller\/src\/default-directory\.ts$/] },
    { from: /komova-harness/g, to: 'komova-bot', only: [/^\.github\//] },
    { from: /komova-harness/g, to: 'komova-workspaces' },
    { from: /deepseek-aidsh/g, to: 'komovakmv' }, // Markdown anchor of @scope/dsh-*
    { from: /deepseek-ai/g, to: 'komova' },
    { from: /DeepSeek[ \u00a0-]?Harness(?:\s?[(（]DSH[)）])?/g, to: 'Komova' },
    { from: /[Dd]eepseek[-_]?[Hh]arness/g, to: 'komova' },
    { from: /DEEPSEEK_HARNESS/g, to: 'KOMOVA' },
    { from: /\b(com|ai)\.deepseek\b/g, to: '$1.komova' }, // desktop bundle identifiers
    { from: /static-deepseek/g, to: 'static-komova' }, // brand color ramp
    // Sign-in, account, and the credentials it issues
    { from: /DeepSeek(?=[ -]?(?:[Aa]ccount|Auth|Onboarding|Konto|Conta\b|账号|账户|帐号|アカウント))/g, to: 'Komova' },
    { from: /deep[Ss]eek(?=[-_]?(?:[Aa]ccount|[Aa]uth|[Oo]nboarding))/g, to: 'komova' },
    { from: /(?<!\p{L})((?:cuentas?|comptes?|contas?|аккаунт\p{L}*|уч[её]тн\p{L}+ запис\p{L}+)(?: d[eao])?) DeepSeek/giu, to: '$1 Komova' },
    { from: SIGN_IN_KEYS, to: line => line.replaceAll('DeepSeek', 'Komova'), only: LOCALE },
    { from: /\b([Ss]ign(?:s|ed|ing)?[ -](?:in|out)(?: to| of| with)?) DeepSeek\b(?! (?:API|Platform|website))/g, to: '$1 Komova' },
    { from: /DeepSeek(?= (?:sign-in|sign-out|login)\b)/g, to: 'Komova' },
    { from: /(登录 ?|退出 ?)DeepSeek/g, to: '$1Komova' },
    { from: /深度求索(?!公司)/g, to: '深度探索' }, // pun on the company name in the "deep diving" status
    // Short name: command, env vars, home folder, package prefix, identifiers
    { from: /(?<![A-Za-z0-9_$%-])DSH(?![A-Za-z0-9_=(]|\.\w|-(?:[A-Z]{2}|[A-Z0-9](?![a-z])))/g, to: 'Komova' },
    { from: /(?<![A-Z])DSH|(?<=-D)DSH|(?<=\\uFEFF)DSH/g, to: 'KMV' },
    { from: /Dsh(?![a-z])/g, to: 'Kmv' },
    { from: /(?:(?<![A-Za-z])|(?<=\\[nrtv])|(?<=%2[Ff])|(?<=\[H))dsh/g, to: 'kmv' },
    { from: /(?<![A-Za-z])dsw(?![a-z])/g, to: 'kmw' },
    // The original also calls itself "Harness", in its text and in its code names
    ...HARNESS,
    // Colors, slogan, and whale-themed wording
    ...colorRules,
    ...Object.entries(PHRASES).map(([from, to]) => ({ from: new RegExp(from.replace(/[{}]/g, '\\$&'), 'g'), to: () => to, only: WORDING })),
    { from: /深度探索/g, to: '处理' , only: [/^packages\/client\/ui-chat\/README/] },
    { from: /greetingDeepDive/g, to: 'greetingReady' },
    { from: /(?<=chat\.)deepDiving/g, to: 'working' },
    { from: /label-deep-diving/g, to: 'label-working' },
    { from: /(powered[ _]by[ -])kmv\b/g, to: '$1Komova' },
    { from: /&logo=deepseek&logoColor=white/g, to: '' },
    { from: /kmv-plugin-whale-pet/g, to: 'kmv-plugin-desk-pet' },
    { from: /whale/g, to: 'sample', only: ASSET_FIXTURES },
    { from: /WHALE/g, to: 'SAMPLE', only: ASSET_FIXTURES },
  ],
}
