/**
 * P2P Thesis SPA — modals, command palette, multi-chart viz, DHT ring canvas.
 */

(function () {
  "use strict";

  const PRELOADER_MS = 1500;
  const NODE_COUNT_MIN = 50;
  const NODE_COUNT_MAX = 80;
  const LINK_DIST = 120;
  const LINK_DIST_SQ = LINK_DIST * LINK_DIST;
  const PARALLAX_STRENGTH = 0.04;

  const TOPOLOGY_ROWS = [
    {
      name: "Структурированная DHT",
      example: "Kademlia, Chord",
      latency: 2,
      latencyLabel: "O(log n) хопов",
      scalability: 5,
      scalabilityLabel: "Высокая при стабильных узлах",
      resilience: "Средняя: churn ломает инварианты",
    },
    {
      name: "Неструктурированная",
      example: "Gnutella (flooding)",
      latency: 5,
      latencyLabel: "TTL-bound, worst-case O(n)",
      scalability: 2,
      scalabilityLabel: "Ограничена шириной fan-out",
      resilience: "Высокая к отдельным отказам",
    },
    {
      name: "Гибридная",
      example: "BitTorrent (трекер + DHT)",
      latency: 3,
      latencyLabel: "Низкая для swarm, DHT для metadata",
      scalability: 5,
      scalabilityLabel: "Масштабируется с роями",
      resilience: "Зависит от трекера/DHT доли",
    },
    {
      name: "Структурированная кольцевая",
      example: "Chord",
      latency: 2,
      latencyLabel: "~½ log₂ N средних хопов",
      scalability: 4,
      scalabilityLabel: "O(log n) state на узел",
      resilience: "Средняя; finger table repair",
    },
    {
      name: "Super-peer / двухуровневая",
      example: "eDonkey, Skype (ист.)",
      latency: 3,
      latencyLabel: "Низкая внутри кластера",
      scalability: 4,
      scalabilityLabel: "Зависит от ёмкости суперузлов",
      resilience: "Низкая к отказу super-peer",
    },
  ];

  /** Random «факты» для FAB */
  const RANDOM_FACTS = [
    "В Mainline DHT BitTorrent идентификаторы узлов — 160 бит, как у SHA-1 infohash (исторически).",
    "Kademlia использует XOR-метрику: d(a,b) = a⊕b; это не метрика в смысле ℝⁿ, но задаёт полезный порядок близости в ID-пространстве.",
    "GossipSub в libp2p строит mesh темы и периодически graft/prune рёбра для баланса избыточности и задержки.",
    "Hole punching работает надёжнее при simultaneous open; при symmetric NAT часто остаётся только TURN-relay.",
    "Chord stabilize() и fix_fingers() — фоновые протоколы, без которых кольцо деградирует при churn.",
    "В CAN (Content Addressable Network) ключ — d-мерный вектор; соседство определяется по координатам, а не XOR.",
    "PEX (Peer Exchange) в BitTorrent снижает нагрузку на трекер, передавая списки пиров по живому соединению.",
    "IPNS записи имеют TTL и требуют переподписи — иначе имя «выцветает» из DHT.",
    "LEDBAT задумывался как низкоприоритетный фоновый TCP; uTP перенёс идею на UDP для торрентов.",
    "В epidemic spread ожидаемое число инфицированных растёт экспоненциально до насыщения, затем логистика.",
    "Репликационный фактор r и независимые отказа дают P(доступность) ≈ 1 − p^r при простой модели.",
    "WebRTC требует signaling channel — это сознательный гибрид P2P + централизованный bootstrap.",
  ];

  /** Узлы 3D / cat — из общей базы p2p-knowledge.js */
  const MESH_NODE_DATA =
    (typeof window !== "undefined" && window.P2PKnowledge && window.P2PKnowledge.meshNodes) || {};

  /** Modal HTML bodies (trusted static content) */
  const MODALS = {
    thesis: {
      title: "Тезис дипломной работы",
      html: `<p>P2P-системы рассматриваются как <strong>самоорганизующиеся оверлеи</strong> поверх IP, где маршрутизация, поиск и устойчивость к отказам достигаются без единого координатора. В работе подчёркивается различие между <em>логической</em> топологией (кто с кем поддерживает сессии) и <em>физической</em> (AS-path, latency).</p>
        <h3>Цели</h3><ul><li>Классификация топологий и протоколов (DHT, gossip, гибриды, super-peer).</li><li>Анализ компромиссов latency / scalability / resilience / стоимость repair.</li><li>Модели угроз: Sybil, Eclipse, poisoning, DoS, кворумные атаки на маршрут.</li><li>Сопоставление «классического» BitTorrent-стека с libp2p/IPFS и браузерным WebRTC.</li></ul>
        <h3>Методология</h3><p>Сравнительный разбор первоисточников и BEP, синтетические модели сложности (O(log n) vs O(n)), обзор инструментов симуляции и чеклист полевых метрик. Интерактивные визуализации иллюстрируют масштабирование и не претендуют на эмпирику конкретной сети без измерений.</p>
        <h3>Ожидаемый вклад</h3><p>Цельная карта знаний для читателя-инженера: от Napster до современных транспортов, с акцентом на то, <strong>какие инварианты</strong> ломаются при churn и злоумышленниках.</p>`,
    },
    "reading-map": {
      title: "Карта чтения",
      html: `<ol><li><strong>Генезис</strong> — история, CAP, экономика, аккордеоны.</li><li><strong>Таксономия</strong> — сортируемая таблица.</li><li><strong>Протоколы</strong> — модальные deep-dive.</li><li><strong>Стек</strong> — bento libp2p.</li><li><strong>Матрица</strong> — сравнение Chord/Kademlia/GossipSub…</li><li><strong>BEP</strong> — таблица расширений BitTorrent.</li><li><strong>IPFS</strong> — блоки, pinning, DAG.</li><li><strong>Транспорты</strong> — вкладки QUIC/TCP/WebRTC.</li><li><strong>Репликация</strong> — r и эразёр-коды.</li><li><strong>Приватность</strong> — метаданные и защита.</li><li><strong>Метрики</strong> — как мерить P2P.</li><li><strong>Визуализации</strong> — графики и canvas.</li><li><strong>Безопасность</strong> — атаки.</li><li><strong>Модели</strong> — Little, Erdős–Rényi, repair.</li><li><strong>FAQ / Библио / Глоссарий</strong>.</li></ol>`,
    },
    "napster-deep": {
      title: "Napster: юридика и архитектура",
      html: `<p>Центральный сервер хранил только индекс; файлы шли напрямую между пользователями. Судебные решения (A&amp;M Records Inc. v. Napster) показали, что <strong>контроль над индексом</strong> = контроль над сетью.</p>
        <h3>Вывод для P2P</h3><ul><li>Метаданные должны быть распределены или content-addressed.</li><li>Любой «центр доверия» — цель регуляторного и технического давления.</li></ul>`,
    },
    "modern-stack": {
      title: "Современный стек",
      html: `<p><strong>libp2p</strong> абстрагирует transport (TCP/QUIC/WebRTC), security (Noise/TLS), muxing, discovery и pubsub.</p>
        <p><strong>IPFS</strong> строит Merkle DAG над блоками; <strong>Bitswap</strong> обменивает want/have сообщениями.</p>
        <p><strong>Hypercore</strong> — append-only лог с репликацией и sparse sync: удобен для кооперативных данных и «живых» архивов.</p>`,
    },
    "cap-p2p": {
      title: "CAP в контексте P2P",
      html: `<p>При сетевом partition P2P-система не может гарантировать одновременно строгую консистентность и полную доступность без компромиссов.</p>
        <h3>Практика</h3><ul><li><strong>Eventual consistency</strong> + анти-энтропия (repair).</li><li><strong>CRDT</strong> для сходимости без центрального сериализатора.</li><li>В DHT — вероятностные гарантии lookup при здоровых допущениях о доле честных узлов.</li></ul>`,
    },
    incentives: {
      title: "Инсентивы и free-riding",
      html: `<p>Без механизмов наказания/поощрения рациональный агент минимизирует upload. <strong>Tit-for-tat</strong> в BitTorrent наказывает жадных пиров choke.</p>
        <p>Токенизация и stake в blockchain-P2P — крайний случай экономического барьера для Sybil.</p>`,
    },
    "proto-kademlia": {
      title: "Kademlia — deep dive",
      html: `<p>k-бакеты группируют пиров по «расстоянию» XOR от локального nodeId. Lookup итеративно сужает множество кандидатов, запрашивая α ближайших известных узлов.</p>
        <h3>Инварианты</h3><ul><li>Каждый bucket покрывает дистанцию [2^i, 2^(i+1)).</li><li>Parallel queries снижают latency и устойчивы к отдельным таймаутам.</li></ul>
        <pre class="mono">FIND_NODE(target):
  candidates ← α closest local contacts to target
  while not converged:
    ask each for k closer nodes
    merge + trim to k best</pre>`,
    },
    "proto-gossip": {
      title: "Gossip / epidemic protocols",
      html: `<p><strong>Push</strong> — инициатор шлёт всем; <strong>pull</strong> — опрашиваешь соседей; <strong>push-pull</strong> комбинирует. Rumor-mongering вводит стадии, чтобы снизить дубликаты.</p>
        <p>Оценка раундов: при fan-out f и n узлах охват часто O(log n) раундов при хорошей связности.</p>`,
    },
    "proto-nat": {
      title: "NAT traversal",
      html: `<p><strong>STUN</strong> возвращает reflexive адрес. <strong>ICE</strong> собирает кандидатов: host, srflx, relay.</p>
        <p>Hole punching требует согласованных портов и времени; <strong>TURN</strong> релеит трафик, создавая централизованную зависимость.</p>`,
    },
    "proto-bt": {
      title: "BitTorrent piece picking",
      html: `<p><strong>Rarest first</strong> выравнивает распределение редких кусков. <strong>Strict priority</strong> помогает последовательному декодированию потоков.</p>
        <p><strong>Endgame</strong>: параллельные запросы последних блоков у всех unchoked пиров, чтобы не застрять на хвосте.</p>`,
    },
    "proto-chord": {
      title: "Chord: кольцо и finger table",
      html: `<p>Идентификаторы на кольце 2^m. Узел n хранит successor и finger[i] = successor((n + 2^i) mod 2^m).</p>
        <p>Lookup: жадные прыжки по finger table к узлу, предшествующему ключу, затем шаг по successor chain.</p>
        <h3>Сложность</h3><p>O(log N) hops, O(log N) state при равномерном распределении.</p>`,
    },
    "proto-merkle": {
      title: "Merkle DAG и Bitswap",
      html: `<p><strong>CID</strong> адресует контент по хешу; граф блоков дедуплицируется автоматически.</p>
        <p><strong>Bitswap</strong>: want-list ↔ have-list; ledgers учитывают баланс байтов между пирами для стимула отдачи.</p>`,
    },
    "stack-transport": {
      title: "Transport layer",
      html: `<p><strong>QUIC</strong>: мультиплексирование без head-of-line blocking, встроенный TLS 1.3, migration (в перспективе для мобильных клиентов).</p>
        <p><strong>WebRTC</strong> DataChannel для браузерных P2P; требует сигналинга (не-P2P bootstrap).</p>`,
    },
    "stack-security": {
      title: "Secure channel",
      html: `<p>libp2p часто использует <strong>Noise</strong> handshakes (XX, IK…) или TLS с self-signed peer certs, где peerId выводится из ключа.</p>`,
    },
    "stack-muxer": {
      title: "Muxing",
      html: `<p><strong>Yamux</strong> и <strong>mplex</strong> мультиплексируют логические потоки. Выбор влияет на backpressure и overhead frame headers.</p>`,
    },
    "stack-discovery": {
      title: "Discovery",
      html: `<p><strong>mDNS</strong> для LAN; <strong>DHT</strong> для глобального peer routing; статические <strong>bootstrap</strong> пиры — уязвимость, если список узкий.</p>`,
    },
    "stack-pubsub": {
      title: "GossipSub",
      html: `<p>Темы строят mesh; <strong>GRAFT/PRUNE</strong> регулирует степень избыточности. IWANT запрашивает пропущенные сообщения.</p>`,
    },
    "stack-bitswap": {
      title: "Bitswap ledgers",
      html: `<p>Локальные ledgers отслеживают «долг» байтов; стратегии отдачи могут приоритизировать пиров с положительным балансом.</p>`,
    },
    "attack-sybil": {
      title: "Sybil: векторы",
      html: `<ul><li>Захват доли маршрутных записей в DHT.</li><li>Манипуляция репутацией в файлообмене.</li><li>Flood мусорными peer records.</li></ul>
        <h3>Контрмеры</h3><p>PoW на PoRep для nodeId, социальные графы доверия, ограничение коннектов с /24 префикса.</p>`,
    },
    "attack-eclipse": {
      title: "Eclipse",
      html: `<p>Жертва видит только вредоносных соседей → контроль над видами цепочек, временем, даже DNS/bootstrap.</p>
        <p>Защита: случайные outgoing peers, anchor connections к известным честным узлам, diversity в AddrBook.</p>`,
    },
    "attack-quorum": {
      title: "Кворум без блокчейна",
      html: `<p>«51%» метафора: контроль над достаточной долей ключевого пространства DHT или над majority bootstraps в молодой сети.</p>`,
    },
    "attack-defense": {
      title: "Чеклист защиты",
      html: `<ul><li>Multi-path DHT lookup.</li><li>Криптоподписи записей (где применимо).</li><li>Rate limits и proof-of-work на дорогие операции.</li><li>Репутация + экономические залоги.</li></ul>`,
    },
    "math-model": {
      title: "Формулы и допущения",
      html: `<p>Ожидаемые хопы Chord: O(log N). Kademlia: итерации пока не стабилизируется множество k ближайших — типично O(log N) при равномерных ID.</p>
        <p>Flooding: ожидаемое число доставок растёт с TTL и средней степенью; без pruning верхняя граница по копиям сообщения — экспоненциальна по радиусу.</p>
        <h3>Little’s Law (очереди RPC)</h3><p>L = λW: среднее число запросов в полёте пропорционально интенсивности и задержке. При перегрузке узла DHT растёт W → таймауты каскадом.</p>
        <h3>Случайный граф</h3><p>Для G(n,p) при p &gt; (1+ε)ln n / n граф связен w.h.p.; диаметр O(log n). Грубая аналогия после случайного bootstrap в P2P.</p>`,
    },
    "term-dht": {
      title: "DHT",
      html: `<p><strong>Distributed Hash Table</strong> — распределённая структура key→value поверх P2P; поиск за O(log n) хопов в структурированных DHT.</p>`,
    },
    "term-overlay": {
      title: "Overlay",
      html: `<p>Логическая сеть поверх IP: узлы и рёбра — это TCP/QUIC сессии, а не физические линки.</p>`,
    },
    "term-churn": {
      title: "Churn",
      html: `<p>Скорость прихода/ухода узлов. Высокий churn разрушает инварианты finger/successor таблиц без repair-протоколов.</p>`,
    },
    "term-sybil": {
      title: "Sybil",
      html: `<p>Атака множественными ложными идентичностями, чтобы перекосить голосование, маршрут или репутацию.</p>`,
    },
    "term-eclipse": {
      title: "Eclipse",
      html: `<p>Изоляция узла от честной части сети заполнением neighborhood вредоносными пирами.</p>`,
    },
    "term-crdt": {
      title: "CRDT",
      html: `<p>Conflict-free Replicated Data Types — структуры данных, сходящиеся без центрального lock при сетевых задержках.</p>`,
    },
    "term-cid": {
      title: "CID",
      html: `<p>Content Identifier в IPFS: самоописывающий хеш (codec + multihash), адресующий блок или DAG.</p>`,
    },
    "term-ice": {
      title: "ICE",
      html: `<p>Interactive Connectivity Establishment — сбор и проверка кандидатов (host, srflx, relay) для установления P2P в NAT.</p>`,
    },
    "term-bep": {
      title: "BEP",
      html: `<p><strong>BitTorrent Enhancement Proposal</strong> — документы, расширяющие базовый протокол: DHT (BEP 5), magnet (BEP 9), uTP (BEP 29) и др. Клиенты заявляют поддержку через extension handshake.</p>`,
    },
    "term-infohash": {
      title: "Infohash",
      html: `<p>SHA-1 (исторически) или SHA-256 (BEP 52) от структуры <code>info</code> в .torrent. Идентифицирует набор файлов и кусков; magnet ссылки используют <code>xt=urn:btih:</code>.</p>`,
    },
    "term-seeder": {
      title: "Seeder",
      html: `<p>Пир, имеющий 100% кусков и продолжающий раздачу. Чем больше сидов, тем выше устойчивость роя к оттоку личеров.</p>`,
    },
    "term-leecher": {
      title: "Leecher",
      html: `<p>Пир без полного набора кусков; после завершения загрузки может стать сидом. Политика choking ограничивает одновременных получателей.</p>`,
    },
    "term-utp": {
      title: "uTP",
      html: `<p>Micro Transport Protocol поверх UDP (BEP 29): снижает head-of-line blocking TCP и может уступать пропускную полосу TCP (LEDBAT-подобная идея добрососедства).</p>`,
    },
    "term-pow": {
      title: "Proof of Work",
      html: `<p>Вычислительная работа для усложнения Sybil: nodeId или сообщение должны удовлетворять порогу хеша. Используется в некоторых DHT и блокчейнах.</p>`,
    },
    "term-merkle": {
      title: "Merkle tree",
      html: `<p>Дерево хешей: листья — блоки данных, корень фиксирует весь набор. Позволяет доказать включение блока логарифмическим числом хешей (Merkle proof).</p>`,
    },
    "term-multihash": {
      title: "Multihash",
      html: `<p>Самоописывающий формат: префикс алгоритма + длина + дайджест. В IPFS CID комбинируется с codec для универсальности.</p>`,
    },
    "term-rendezvous": {
      title: "Rendezvous",
      html: `<p>Точка встречи для пиров, не обменивающихся данными напрямую до сигналинга (типично WebRTC). Может быть централизованным сервером или распределённой регистрацией.</p>`,
    },
    "term-bitswap": {
      title: "Bitswap",
      html: `<p>Протокол обмена блоками IPFS: want/have сообщения, ledgers учёта байтов, стратегии приоритизации редких CID.</p>`,
    },
    "bep-notes": {
      title: "Совместимость BitTorrent-клиентов",
      html: `<p>Клиенты различаются поддержкой DHT, PEX, шифрования протокола, части BEP. Для исследования роя фиксируйте версию клиента и включённые расширения.</p>
        <h3>Практика</h3><ul><li>Проверяйте, один ли infohash при сравнении swarm.</li><li>Private flag в торренте отключает DHT/PEX по спецификации.</li><li>Миграция на SHA-256 pieces (BEP 52) меняет infohash — это новый объект с точки зрения сети.</li></ul>`,
    },
    "biblio-deep": {
      title: "Темы для углубления",
      html: `<ul><li>Распределённые файловые системы (OceanStore, Farsite) — исторический контекст до DHT.</li><li>Structured overlay surveys (Lua et al.) — сравнение Chord/Pastry/Tapestry.</li><li>Атаки на Tor и Bitcoin P2P — методологии измерения изоляции.</li><li>IETF QUIC и TLS 1.3 — транспорт для современных стеков.</li><li>CRDT surveys (Shapiro et al.) — для кооперативных P2P-редакторов.</li></ul>
        <p>Для диплома сверяйте библиографию с требованиями кафедры (ГОСТ / APA).</p>`,
    },
    "measure-deep": {
      title: "A/B в симуляции P2P",
      html: `<p>Разделите сценарии: <strong>baseline</strong> (стандартные параметры churn) и <strong>treatment</strong> (изменённый fan-out, размер bucket, задержка RPC). Собирайте распределения, не только средние — tail latency часто доминирует в UX.</p>
        <p>Используйте доверительные интервалы; при низкой репликации прогонов избегайте ложных выводов из одного seed RNG.</p>`,
    },
    "random-fact": {
      title: "Случайный факт",
      html: "",
    },
  };

  let modalPreviouslyFocused = null;
  let cmdSelectedIndex = 0;

  function initGlitchText(root) {
    (root || document).querySelectorAll(".glitch-hover").forEach((el) => {
      el.dataset.text = el.textContent.trim();
    });
  }

  function initPreloader() {
    const pre = document.getElementById("preloader");
    if (!pre) return;
    window.setTimeout(() => {
      pre.classList.add("is-hidden");
      document.body.classList.add("is-ready");
    }, PRELOADER_MS);
  }

  function initReadProgress() {
    const bar = document.getElementById("readProgress");
    if (!bar) return;
    function update() {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      const pct = max <= 0 ? 100 : Math.min(100, Math.round((scrollTop / max) * 100));
      bar.style.width = pct + "%";
      bar.setAttribute("aria-valuenow", String(pct));
    }
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    update();
  }

  function initCursorGlow() {
    const glow = document.getElementById("cursorGlow");
    if (!glow || window.matchMedia("(pointer: coarse)").matches) return;
    let raf = 0;
    let mx = 0;
    let my = 0;
    window.addEventListener(
      "mousemove",
      (e) => {
        mx = e.clientX;
        my = e.clientY;
        if (!raf) {
          raf = requestAnimationFrame(() => {
            raf = 0;
            glow.style.left = mx + "px";
            glow.style.top = my + "px";
          });
        }
      },
      { passive: true }
    );
  }

  function initNodeCounter() {
    const el = document.getElementById("nodeCounter");
    if (!el) return;
    const target = 15200 + Math.floor(Math.random() * 1200);
    const duration = 1800;
    const t0 = performance.now();
    function easeOutCubic(t) {
      return 1 - Math.pow(1 - t, 3);
    }
    function frame(now) {
      const t = Math.min(1, (now - t0) / duration);
      el.textContent = Math.round(target * easeOutCubic(t)).toLocaleString("ru-RU");
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function initReveal() {
    const sections = document.querySelectorAll(".reveal");
    if (!sections.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("is-visible");
            io.unobserve(en.target);
          }
        });
      },
      { root: null, rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    sections.forEach((s) => io.observe(s));
  }

  function initSmoothAnchors() {
    document.querySelectorAll('a[href^="#"]').forEach((a) => {
      a.addEventListener("click", (e) => {
        const id = a.getAttribute("href");
        if (!id || id === "#") return;
        const target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        const header = document.querySelector(".site-header");
        const offset = header ? header.offsetHeight : 0;
        const top = target.getBoundingClientRect().top + window.scrollY - offset - 12;
        window.scrollTo({ top, behavior: "smooth" });
      });
    });
  }

  function renderTable(sortKey) {
    const tbody = document.getElementById("topologyTableBody");
    if (!tbody) return;
    const rows = [...TOPOLOGY_ROWS].sort((a, b) => {
      if (sortKey === "latency") return a.latency - b.latency;
      return b.scalability - a.scalability;
    });
    tbody.innerHTML = rows
      .map(
        (r) => `<tr>
        <td>${r.name}</td>
        <td>${r.example}</td>
        <td>${r.latencyLabel}</td>
        <td>${r.scalabilityLabel}</td>
        <td>${r.resilience}</td>
      </tr>`
      )
      .join("");
    tbody.classList.remove("is-animating");
    void tbody.offsetWidth;
    tbody.classList.add("is-animating");
    window.setTimeout(() => tbody.classList.remove("is-animating"), 500);
  }

  function initTopologyTable() {
    let sortKey = "latency";
    renderTable(sortKey);
    const latBtn = document.getElementById("sortLatency");
    const scBtn = document.getElementById("sortScalability");
    function setActive(btn) {
      [latBtn, scBtn].forEach((b) => b && b.classList.remove("is-active"));
      if (btn) btn.classList.add("is-active");
    }
    latBtn?.addEventListener("click", () => {
      sortKey = "latency";
      setActive(latBtn);
      renderTable(sortKey);
    });
    scBtn?.addEventListener("click", () => {
      sortKey = "scalability";
      setActive(scBtn);
      renderTable(sortKey);
    });
  }

  /* --- Modals --- */
  function openModal(id) {
    const cfg = MODALS[id];
    if (!cfg && id !== "random-fact") return;
    const backdrop = document.getElementById("modalBackdrop");
    const root = document.getElementById("modalRoot");
    const titleEl = document.getElementById("modalTitle");
    const bodyEl = document.getElementById("modalBody");
    if (!backdrop || !root || !titleEl || !bodyEl) return;

    closeCmdPalette();
    window.P2PAssist?.close();

    modalPreviouslyFocused = document.activeElement;

    let title = cfg?.title || "Факт";
    let html = cfg?.html || "";
    if (id === "random-fact") {
      title = "Случайный факт";
      html = `<p>${RANDOM_FACTS[Math.floor(Math.random() * RANDOM_FACTS.length)]}</p>`;
    }

    titleEl.textContent = title;
    bodyEl.innerHTML = html;
    initGlitchText(titleEl.parentElement);

    backdrop.hidden = false;
    root.hidden = false;
    document.body.classList.add("modal-open");

    requestAnimationFrame(() => {
      backdrop.classList.add("is-open");
      root.classList.add("is-open");
    });

    const closeBtn = document.getElementById("modalClose");
    closeBtn?.focus();
  }

  function closeModal() {
    const backdrop = document.getElementById("modalBackdrop");
    const root = document.getElementById("modalRoot");
    if (!backdrop || !root) return;
    backdrop.classList.remove("is-open");
    root.classList.remove("is-open");
    window.setTimeout(() => {
      backdrop.hidden = true;
      root.hidden = true;
      document.body.classList.remove("modal-open");
      if (modalPreviouslyFocused && typeof modalPreviouslyFocused.focus === "function") {
        modalPreviouslyFocused.focus();
      }
    }, 320);
  }

  function initModals() {
    document.querySelectorAll("[data-open-modal]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.getAttribute("data-open-modal");
        if (id) openModal(id);
      });
    });
    document.getElementById("modalClose")?.addEventListener("click", closeModal);
    document.getElementById("modalBackdrop")?.addEventListener("click", closeModal);
    document.getElementById("modalRoot")?.addEventListener("click", (e) => {
      if (e.target === document.getElementById("modalRoot")) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const pal = document.getElementById("cmdPalette");
        if (pal && !pal.hidden) {
          closeCmdPalette();
          return;
        }
        if (document.body.classList.contains("mesh-assist-open")) {
          window.P2PAssist?.close();
          return;
        }
        if (document.body.classList.contains("modal-open")) closeModal();
      }
    });
  }

  window.__p2pOpenModal = openModal;

  /* --- Command palette --- */
  const CMD_ITEMS = [
    { type: "assistant", label: "Mesh-5 · reasoning по курсу", sub: "Ctrl+/", id: "" },
    { type: "href", label: "Лаборатория: квиз и симуляции", sub: "страница", href: "lab.html" },
    { type: "anchor", label: "Генезис P2P", sub: "раздел", href: "#genesis" },
    { type: "anchor", label: "Таксономия топологий", sub: "раздел", href: "#taxonomy" },
    { type: "anchor", label: "Протоколы", sub: "раздел", href: "#protocols" },
    { type: "anchor", label: "Стек (bento)", sub: "раздел", href: "#stack" },
    { type: "anchor", label: "Матрица протоколов", sub: "раздел", href: "#spec-matrix" },
    { type: "anchor", label: "BEP / BitTorrent", sub: "раздел", href: "#bep" },
    { type: "anchor", label: "IPFS блок", sub: "раздел", href: "#ipfs-block" },
    { type: "anchor", label: "QUIC / WebRTC", sub: "раздел", href: "#transports" },
    { type: "anchor", label: "Репликация", sub: "раздел", href: "#replication" },
    { type: "anchor", label: "Приватность", sub: "раздел", href: "#privacy" },
    { type: "anchor", label: "Mesh-core 3D + CLI", sub: "раздел", href: "#mesh-core" },
    { type: "anchor", label: "Control / data plane", sub: "раздел", href: "#control-plane" },
    { type: "anchor", label: "Византийские узлы", sub: "раздел", href: "#byzantine" },
    { type: "anchor", label: "SRE / эксплуатация", sub: "раздел", href: "#ops-p2p" },
    { type: "anchor", label: "Мобильный край", sub: "раздел", href: "#mobile-edge" },
    { type: "anchor", label: "Формальные методы", sub: "раздел", href: "#formal-p2p" },
    { type: "anchor", label: "Метрики измерений", sub: "раздел", href: "#measure" },
    { type: "anchor", label: "Визуализации", sub: "раздел", href: "#viz" },
    { type: "anchor", label: "Безопасность", sub: "раздел", href: "#security" },
    { type: "anchor", label: "Модели / производительность", sub: "раздел", href: "#performance" },
    { type: "anchor", label: "FAQ", sub: "раздел", href: "#faq" },
    { type: "anchor", label: "Библиография", sub: "раздел", href: "#biblio" },
    { type: "anchor", label: "Глоссарий", sub: "раздел", href: "#glossary" },
    { type: "modal", label: "Тезис работы", sub: "модалка", id: "thesis" },
    { type: "modal", label: "Kademlia deep-dive", sub: "модалка", id: "proto-kademlia" },
    { type: "modal", label: "Chord / кольцо", sub: "модалка", id: "proto-chord" },
    { type: "modal", label: "Sybil атака", sub: "модалка", id: "attack-sybil" },
    { type: "modal", label: "BEP заметки", sub: "модалка", id: "bep-notes" },
    { type: "modal", label: "Метрики A/B", sub: "модалка", id: "measure-deep" },
    { type: "modal", label: "Термин: DHT", sub: "глоссарий", id: "term-dht" },
    { type: "modal", label: "Термин: CRDT", sub: "глоссарий", id: "term-crdt" },
    { type: "modal", label: "Термин: Bitswap", sub: "глоссарий", id: "term-bitswap" },
  ];

  let cmdFiltered = [];

  function renderCmdList(filter) {
    const list = document.getElementById("cmdList");
    if (!list) return;
    const q = (filter || "").trim().toLowerCase();
    cmdFiltered = CMD_ITEMS.filter(
      (it) =>
        !q ||
        it.label.toLowerCase().includes(q) ||
        it.sub.toLowerCase().includes(q) ||
        (it.href && it.href.toLowerCase().includes(q))
    );
    cmdSelectedIndex = 0;
    list.innerHTML = cmdFiltered
      .map(
        (it, i) =>
          `<li class="cmd-palette__item${i === 0 ? " is-active" : ""}" role="option" data-idx="${i}">
            <span class="mono">${it.sub}</span>${it.label}
          </li>`
      )
      .join("");
    list.querySelectorAll(".cmd-palette__item").forEach((li) => {
      li.addEventListener("mousedown", (e) => e.preventDefault());
      li.addEventListener("click", () => {
        const idx = parseInt(li.getAttribute("data-idx"), 10);
        runCmdItem(cmdFiltered[idx]);
      });
    });
  }

  function setCmdActive(idx) {
    const list = document.getElementById("cmdList");
    if (!list) return;
    const items = list.querySelectorAll(".cmd-palette__item");
    items.forEach((el, i) => el.classList.toggle("is-active", i === idx));
  }

  function runCmdItem(item) {
    if (!item) return;
    closeCmdPalette();
    if (item.type === "assistant") {
      window.P2PAssist?.open();
    } else if (item.type === "href") {
      window.location.href = item.href;
    } else if (item.type === "anchor") {
      const el = document.querySelector(item.href);
      if (el) {
        const header = document.querySelector(".site-header");
        const offset = header ? header.offsetHeight : 0;
        const top = el.getBoundingClientRect().top + window.scrollY - offset - 12;
        window.scrollTo({ top, behavior: "smooth" });
      }
    } else if (item.type === "modal") {
      openModal(item.id);
    }
  }

  function openCmdPalette() {
    const pal = document.getElementById("cmdPalette");
    const input = document.getElementById("cmdInput");
    if (!pal || !input) return;
    window.P2PAssist?.close();
    pal.hidden = false;
    pal.setAttribute("aria-hidden", "false");
    input.value = "";
    renderCmdList("");
    input.focus();
  }

  function closeCmdPalette() {
    const pal = document.getElementById("cmdPalette");
    if (pal) {
      pal.hidden = true;
      pal.setAttribute("aria-hidden", "true");
    }
  }

  function initCommandPalette() {
    const input = document.getElementById("cmdInput");
    const pal = document.getElementById("cmdPalette");
    pal?.setAttribute("aria-hidden", "true");

    document.getElementById("openCmdPalette")?.addEventListener("click", (e) => {
      e.stopPropagation();
      openCmdPalette();
    });
    document.getElementById("fabPalette")?.addEventListener("click", (e) => {
      e.stopPropagation();
      openCmdPalette();
    });

    /* Закрытие по клику вне панели (без полноэкранной подложки) */
    document.addEventListener(
      "mousedown",
      (e) => {
        const p = document.getElementById("cmdPalette");
        if (!p || p.hidden) return;
        const panel = p.querySelector(".cmd-palette__panel");
        if (panel && panel.contains(e.target)) return;
        if (
          e.target.closest(
            "#openCmdPalette, #heroOpenPalette, #fabPalette, #fabAssist, #accentCycle, #openCliDock, #fabCli, #cliDock, .cli-dock, #meshAssist, #openMeshAssist, #heroOpenAssist, .mesh-assist"
          )
        )
          return;
        closeCmdPalette();
      },
      true
    );

    input?.addEventListener("input", () => renderCmdList(input.value));

    input?.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        cmdSelectedIndex = Math.min(cmdFiltered.length - 1, cmdSelectedIndex + 1);
        setCmdActive(cmdSelectedIndex);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        cmdSelectedIndex = Math.max(0, cmdSelectedIndex - 1);
        setCmdActive(cmdSelectedIndex);
      } else if (e.key === "Enter") {
        e.preventDefault();
        runCmdItem(cmdFiltered[cmdSelectedIndex]);
      }
    });

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (pal && !pal.hidden) closeCmdPalette();
        else openCmdPalette();
      }
    });
  }

  /* --- FAB + CRT --- */
  function initFab() {
    const fab = document.querySelector(".fab");
    const toggle = document.getElementById("fabToggle");
    const scanBtn = document.getElementById("fabScan");
    const factBtn = document.getElementById("fabFact");
    toggle?.addEventListener("click", () => fab?.classList.toggle("is-open"));
    factBtn?.addEventListener("click", () => {
      openModal("random-fact");
      fab?.classList.remove("is-open");
    });
    scanBtn?.addEventListener("click", () => {
      document.documentElement.classList.toggle("scanlines-on");
      fab?.classList.remove("is-open");
    });
  }

  const ACCENT_THEMES = [
    { accent: "#5ee0d0", dim: "rgba(94, 224, 208, 0.15)", glow: "rgba(94, 224, 208, 0.35)" },
    { accent: "#c792ea", dim: "rgba(199, 146, 234, 0.18)", glow: "rgba(199, 146, 234, 0.38)" },
    { accent: "#ffcb6b", dim: "rgba(255, 203, 107, 0.16)", glow: "rgba(255, 203, 107, 0.32)" },
    { accent: "#82aaff", dim: "rgba(130, 170, 255, 0.16)", glow: "rgba(130, 170, 255, 0.36)" },
    { accent: "#f78c6c", dim: "rgba(247, 140, 108, 0.14)", glow: "rgba(247, 140, 108, 0.3)" },
  ];
  let accentThemeIndex = 0;

  function initAccentCycle() {
    document.getElementById("accentCycle")?.addEventListener("click", (e) => {
      e.stopPropagation();
      accentThemeIndex = (accentThemeIndex + 1) % ACCENT_THEMES.length;
      const t = ACCENT_THEMES[accentThemeIndex];
      const root = document.documentElement;
      root.style.setProperty("--accent", t.accent);
      root.style.setProperty("--accent-dim", t.dim);
      root.style.setProperty("--accent-glow", t.glow);
    });
  }

  function initReadingTime() {
    const out = document.getElementById("readingTime");
    const main = document.querySelector("main");
    if (!out || !main) return;
    const words = main.innerText.trim().split(/\s+/).filter(Boolean).length;
    const minutes = Math.max(1, Math.round(words / 200));
    out.textContent = `≈ ${minutes} мин чтения · ${words.toLocaleString("ru-RU")} слов в main`;
  }

  function initBackToTop() {
    const btn = document.getElementById("backToTop");
    const prog = btn?.querySelector(".back-top__prog");
    const C = 2 * Math.PI * 16;
    function tick() {
      const st = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max <= 0 ? 1 : Math.min(1, st / max);
      if (btn) btn.hidden = st < 400;
      if (prog) {
        prog.style.strokeDasharray = String(C);
        prog.style.strokeDashoffset = String(C * (1 - p));
      }
    }
    btn?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    window.addEventListener("scroll", tick, { passive: true });
    tick();
  }

  function initCopyCode() {
    document.querySelectorAll("[data-copy-for]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-copy-for");
        const pre = id ? document.getElementById(id) : null;
        const code = pre?.querySelector("code");
        const text = code ? code.innerText : "";
        try {
          await navigator.clipboard.writeText(text);
          const prev = btn.textContent;
          btn.textContent = "ok";
          window.setTimeout(() => {
            btn.textContent = prev;
          }, 1400);
        } catch {
          btn.textContent = "err";
          window.setTimeout(() => {
            btn.textContent = "copy";
          }, 1400);
        }
      });
    });
  }

  /** 3D mesh + нижняя консоль p2psh */
  function initMeshCore3D() {
    const THREE = window.THREE;
    const wrap = document.getElementById("threeViewport");
    const canvas = document.getElementById("threeCanvas");
    const hud = document.getElementById("threeHud");
    if (!THREE || !wrap || !canvas) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x07080c, 0.042);

    const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 200);
    camera.position.set(0, 3.5, 36);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    scene.add(new THREE.AmbientLight(0x6688aa, 0.38));
    const p1 = new THREE.PointLight(0x5ee0d0, 1.15, 90);
    p1.position.set(14, 22, 26);
    scene.add(p1);
    const p2 = new THREE.PointLight(0x9b7ed9, 0.55, 110);
    p2.position.set(-22, -8, 14);
    scene.add(p2);

    const root = new THREE.Group();
    scene.add(root);

    const PHI = Math.PI * (3 - Math.sqrt(5));
    const keys = Object.keys(MESH_NODE_DATA);
    const n = keys.length;
    const R = 11.5;
    const positions = [];
    const meshes = [];

    keys.forEach((id, i) => {
      const y = n === 1 ? 0 : 1 - (i / (n - 1)) * 2;
      const rad = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = PHI * i;
      const x = Math.cos(theta) * rad * R;
      const z = Math.sin(theta) * rad * R;
      const yy = y * R;
      positions.push(new THREE.Vector3(x, yy, z));

      const geo = new THREE.IcosahedronGeometry(0.92, 1);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x3aa899,
        emissive: 0x031815,
        metalness: 0.42,
        roughness: 0.38,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, yy, z);
      mesh.userData.nodeId = id;
      root.add(mesh);
      meshes.push(mesh);
    });

    const lineMat = new THREE.LineBasicMaterial({
      color: 0x5ee0d0,
      transparent: true,
      opacity: 0.2,
    });
    const linkMax = 15;
    const lv = [];
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        if (positions[i].distanceTo(positions[j]) < linkMax) {
          lv.push(positions[i].x, positions[i].y, positions[i].z, positions[j].x, positions[j].y, positions[j].z);
        }
      }
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(lv, 3));
    const lines = new THREE.LineSegments(lg, lineMat);
    root.add(lines);

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let rotY = 0;
    let rotX = 0;
    let scanPulse = 0;

    function resize() {
      const w = wrap.clientWidth;
      const h = Math.max(320, wrap.clientHeight || 400);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    resize();
    new ResizeObserver(resize).observe(wrap);

    function setNdc(ev) {
      const rect = canvas.getBoundingClientRect();
      ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -(((ev.clientY - rect.top) / rect.height) * 2 - 1);
    }

    function pickMesh() {
      raycaster.setFromCamera(ndc, camera);
      const h = raycaster.intersectObjects(meshes);
      return h.length ? h[0].object : null;
    }

    canvas.addEventListener("mousemove", (ev) => {
      setNdc(ev);
      const hit = pickMesh();
      meshes.forEach((m) => {
        const on = m === hit;
        m.material.emissive.setHex(on ? 0x144040 : 0x031815);
        m.scale.setScalar(on ? 1.12 : 1);
      });
      if (hud) {
        hud.textContent = hit ? hit.userData.nodeId + " · click = cat" : "hover / click node";
      }
    });

    canvas.addEventListener("click", () => {
      const hit = pickMesh();
      if (hit?.userData.nodeId && typeof window.__p2pCliCat === "function") {
        window.__p2pCliCat(hit.userData.nodeId);
      }
    });

    canvas.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      const move = (ev) => {
        rotX += (ev.movementY || 0) * 0.004;
        rotY += (ev.movementX || 0) * 0.004;
      };
      const up = () => {
        window.removeEventListener("mousemove", move);
        window.removeEventListener("mouseup", up);
      };
      window.addEventListener("mousemove", move);
      window.addEventListener("mouseup", up);
    });

    window.__p2pMeshScan = () => {
      scanPulse = 1;
    };

    window.__p2pMeshFocus = (id) => {
      const m = meshes.find((x) => x.userData.nodeId === id);
      if (!m) return;
      const dir = m.position.clone().normalize();
      camera.position.lerp(dir.multiplyScalar(38), 0.35);
      camera.lookAt(0, 0, 0);
    };

    function loop() {
      requestAnimationFrame(loop);
      const t = performance.now() * 0.001;
      scanPulse *= 0.9;
      lineMat.opacity = 0.16 + scanPulse * 0.55;
      root.rotation.y = t * 0.11 + rotY;
      root.rotation.x = Math.sin(t * 0.06) * 0.05 + rotX;
      renderer.render(scene, camera);
    }
    loop();
  }

  function initCliConsole() {
    const dock = document.getElementById("cliDock");
    const out = document.getElementById("cliOut");
    const inp = document.getElementById("cliIn");
    if (!dock || !out || !inp) return;

    const hist = [];
    let hi = 0;

    function scrollCli() {
      out.scrollTop = out.scrollHeight;
    }

    function println(line) {
      out.textContent += (out.textContent ? "\n" : "") + line;
      scrollCli();
    }

    function printWelcome() {
      println(
        "p2psh 1.0 — mesh thesis console\nhelp | ls | cat | goto | open | ask | scan | focus | theme | fact | peers | clear"
      );
    }

    window.__p2pCliCat = (id) => {
      const d = MESH_NODE_DATA[id];
      if (!d) {
        println("unknown shard: " + id);
        return;
      }
      println("── " + d.title + " ──\n" + d.body);
    };

    function gotoSection(id) {
      const el = document.getElementById(id) || document.querySelector("#" + id.replace(/^#/, ""));
      if (!el) {
        println("section not found: " + id);
        return;
      }
      const header = document.querySelector(".site-header");
      const off = header ? header.offsetHeight : 0;
      const top = el.getBoundingClientRect().top + window.scrollY - off - 12;
      window.scrollTo({ top, behavior: "smooth" });
      println("goto → #" + el.id);
    }

    function runLine(raw) {
      const line = raw.trim();
      if (!line) return;
      hist.push(line);
      hi = hist.length;
      println("$ " + line);
      const low = line.toLowerCase();
      const parts = line.split(/\s+/);
      const cmd = parts[0].toLowerCase();

      if (cmd === "help" || cmd === "?") {
        println(
          "ls | cat <id> | goto <section> | open <modalId> | ask <текст> — Mesh-ассистент\n scan | focus <id> | theme | fact | peers | clear | cls"
        );
      } else if (cmd === "clear" || cmd === "cls") {
        out.textContent = "";
        printWelcome();
      } else if (cmd === "ls") {
        println(Object.keys(MESH_NODE_DATA).join("  "));
      } else if (cmd === "cat" && parts[1]) {
        window.__p2pCliCat(parts[1].toLowerCase());
      } else if (cmd === "goto" && parts[1]) {
        gotoSection(parts[1].replace(/^#/, ""));
      } else if (cmd === "open" && parts.length > 1) {
        const mid = parts.slice(1).join("-");
        openModal(mid);
        println("open modal: " + mid);
      } else if (cmd === "scan") {
        window.__p2pMeshScan?.();
        println("scan pulse sent to mesh renderer");
      } else if (cmd === "focus" && parts[1]) {
        window.__p2pMeshFocus?.(parts[1].toLowerCase());
        println("focus → " + parts[1]);
      } else if (cmd === "theme") {
        document.getElementById("accentCycle")?.click();
        println("accent cycled");
      } else if (cmd === "fact") {
        println(RANDOM_FACTS[Math.floor(Math.random() * RANDOM_FACTS.length)]);
      } else if (cmd === "peers") {
        println("simulated mesh peers: " + document.getElementById("nodeCounter")?.textContent || "n/a");
      } else if (cmd === "ask") {
        const rest = parts.slice(1).join(" ").trim();
        if (!rest) {
          println("ask <вопрос> — ответ из локальной базы (как Mesh-ассистент)");
        } else if (window.P2PKnowledge && window.P2PKnowledge.matchExpert) {
          const r = window.P2PKnowledge.matchExpert(rest);
          println(r.text);
          if (r.modal) println("→ модалка: open " + r.modal);
          if (r.anchor) println("→ ссылка: " + r.anchor);
        } else {
          println("P2PKnowledge не загружена");
        }
      } else {
        println("неизвестная команда. help — список.");
      }
    }

    function openDock() {
      dock.hidden = false;
      printWelcome();
      inp.focus();
    }

    function closeDock() {
      dock.hidden = true;
    }

    function toggleDock() {
      if (dock.hidden) openDock();
      else closeDock();
    }

    document.getElementById("openCliDock")?.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleDock();
    });
    document.getElementById("fabCli")?.addEventListener("click", (e) => {
      e.stopPropagation();
      openDock();
      document.querySelector(".fab")?.classList.remove("is-open");
    });
    document.getElementById("cliMinimize")?.addEventListener("click", () => closeDock());
    document.getElementById("cliClear")?.addEventListener("click", () => {
      out.textContent = "";
      printWelcome();
    });

    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        runLine(inp.value);
        inp.value = "";
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (hi > 0) {
          hi -= 1;
          inp.value = hist[hi] || "";
        }
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (hi < hist.length - 1) {
          hi += 1;
          inp.value = hist[hi] || "";
        } else {
          hi = hist.length;
          inp.value = "";
        }
      }
    });

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "`") {
        e.preventDefault();
        toggleDock();
      }
    });
  }

  /* --- Network canvas (background) --- */
  function initNetworkCanvas() {
    const canvas = document.getElementById("networkCanvas");
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const n = NODE_COUNT_MIN + Math.floor(Math.random() * (NODE_COUNT_MAX - NODE_COUNT_MIN + 1));
    const nodes = [];
    let width = 0;
    let height = 0;
    let mouseX = 0;
    let mouseY = 0;
    let hasMouse = false;

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let i = 0; i < nodes.length; i++) {
        nodes[i].x = Math.min(nodes[i].x, width - 4);
        nodes[i].y = Math.min(nodes[i].y, height - 4);
      }
    }

    for (let i = 0; i < n; i++) {
      nodes.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 0.55,
        vy: (Math.random() - 0.5) * 0.55,
        r: 1.2 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
      });
    }

    window.addEventListener(
      "mousemove",
      (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        hasMouse = true;
      },
      { passive: true }
    );

    resize();
    window.addEventListener("resize", resize, { passive: true });

    let t0 = performance.now();
    function tick(now) {
      const dt = Math.min(32, now - t0);
      t0 = now;
      const cx = width * 0.5;
      const cy = height * 0.5;
      const px = hasMouse ? (mouseX - cx) * PARALLAX_STRENGTH : 0;
      const py = hasMouse ? (mouseY - cy) * PARALLAX_STRENGTH : 0;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i];
        p.vx += (Math.random() - 0.5) * 0.08;
        p.vy += (Math.random() - 0.5) * 0.08;
        p.vx *= 0.992;
        p.vy *= 0.992;
        p.x += p.vx * (dt / 16);
        p.y += p.vy * (dt / 16);
        if (p.x < 0 || p.x > width) {
          p.vx *= -0.85;
          p.x = Math.max(0, Math.min(width, p.x));
        }
        if (p.y < 0 || p.y > height) {
          p.vy *= -0.85;
          p.y = Math.max(0, Math.min(height, p.y));
        }
        p.phase += dt * 0.002;
      }

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < LINK_DIST_SQ) {
            const alpha = (1 - Math.sqrt(d2) / LINK_DIST) * 0.35;
            ctx.strokeStyle = `rgba(94, 224, 208, ${alpha})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(a.x + px * 0.3, a.y + py * 0.3);
            ctx.lineTo(b.x + px * 0.3, b.y + py * 0.3);
            ctx.stroke();
          }
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i];
        const ox = px * (0.5 + (i % 5) * 0.08);
        const oy = py * (0.5 + (i % 7) * 0.06);
        const pulse = 0.65 + 0.35 * Math.sin(p.phase);
        ctx.beginPath();
        ctx.arc(p.x + ox, p.y + oy, p.r * pulse, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(200, 210, 235, ${0.45 + 0.35 * pulse})`;
        ctx.fill();
      }

      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* --- DHT ring mini canvas --- */
  function initRingCanvas() {
    const canvas = document.getElementById("ringCanvas");
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const cx = W / 2;
    const cy = H / 2;
    const R = Math.min(W, H) * 0.36;
    const m = 12;
    let t = 0;

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const angles = [];
      for (let i = 0; i < m; i++) angles.push((i / m) * Math.PI * 2 - Math.PI / 2);

      ctx.strokeStyle = "rgba(94, 224, 208, 0.2)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      const pts = angles.map((a) => ({ x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) }));

      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m;
        ctx.strokeStyle = "rgba(120, 140, 180, 0.25)";
        ctx.beginPath();
        ctx.moveTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[j].x, pts[j].y);
        ctx.stroke();
      }

      const q = (t * 0.35) % m;
      const from = Math.floor(q);
      const to = (from + 3) % m;
      ctx.strokeStyle = "rgba(94, 224, 208, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pts[from].x, pts[from].y);
      ctx.lineTo(pts[to].x, pts[to].y);
      ctx.stroke();

      for (let i = 0; i < m; i++) {
        const active = i === from || i === to;
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, active ? 7 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = active ? "rgba(94, 224, 208, 0.95)" : "rgba(200, 210, 235, 0.55)";
        ctx.fill();
      }

      ctx.fillStyle = "rgba(140, 160, 200, 0.7)";
      ctx.font = "10px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.fillText("lookup hop", cx, cy + R + 22);

      t += 1;
      requestAnimationFrame(draw);
    }
    draw();
  }

  function chartCommonTheme() {
    const rootStyles = getComputedStyle(document.documentElement);
    return {
      accent: rootStyles.getPropertyValue("--accent").trim() || "#5ee0d0",
      muted: rootStyles.getPropertyValue("--text-muted").trim() || "#8b92a8",
    };
  }

  function initAllCharts() {
    if (typeof Chart === "undefined") return;
    const { accent, muted } = chartCommonTheme();

    const lat = document.getElementById("latencyChart");
    if (lat) {
      const N = [64, 256, 1024, 4096, 16384, 65536];
      const log2 = (x) => Math.log(x) / Math.LN2;
      new Chart(lat, {
        type: "line",
        data: {
          labels: N.map((n) => n.toLocaleString("ru-RU")),
          datasets: [
            {
              label: "DHT lookup O(log n)",
              data: N.map((n) => 12 + 28 * log2(n)),
              borderColor: accent,
              backgroundColor: "rgba(94, 224, 208, 0.08)",
              tension: 0.35,
              fill: true,
              pointRadius: 3,
            },
            {
              label: "Flooding тренд O(n)",
              data: N.map((n) => 8 + n * 0.0012),
              borderColor: "rgba(140, 160, 200, 0.85)",
              borderDash: [6, 4],
              tension: 0.25,
              fill: false,
              pointRadius: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { intersect: false, mode: "index" },
          plugins: {
            legend: { labels: { color: muted, font: { family: "'JetBrains Mono', monospace", size: 10 } } },
          },
          scales: {
            x: { ticks: { color: muted, maxRotation: 45 }, grid: { color: "rgba(120, 140, 180, 0.08)" } },
            y: { ticks: { color: muted }, grid: { color: "rgba(120, 140, 180, 0.08)" } },
          },
        },
      });
    }

    const radarEl = document.getElementById("radarTopology");
    if (radarEl) {
      new Chart(radarEl, {
        type: "radar",
        data: {
          labels: ["Latency↓", "Scale↑", "Repair cost↓", "Chaos tol↑"],
          datasets: [
            {
              label: "DHT (Kademlia)",
              data: [82, 88, 55, 62],
              borderColor: accent,
              backgroundColor: "rgba(94, 224, 208, 0.15)",
            },
            {
              label: "Flooding",
              data: [40, 45, 90, 78],
              borderColor: "rgba(140, 160, 200, 0.9)",
              backgroundColor: "rgba(140, 160, 200, 0.1)",
            },
            {
              label: "Гибрид BT",
              data: [72, 92, 68, 70],
              borderColor: "rgba(120, 180, 255, 0.85)",
              backgroundColor: "rgba(120, 180, 255, 0.08)",
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            r: {
              angleLines: { color: "rgba(120, 140, 180, 0.15)" },
              grid: { color: "rgba(120, 140, 180, 0.12)" },
              pointLabels: { color: muted, font: { size: 10 } },
              suggestedMin: 0,
              suggestedMax: 100,
              ticks: { display: false },
            },
          },
          plugins: { legend: { labels: { color: muted, font: { size: 10 } } } },
        },
      });
    }

    const gossipEl = document.getElementById("gossipChart");
    if (gossipEl) {
      const rounds = [1, 2, 3, 4, 5, 6, 7, 8];
      const fan3 = rounds.map((r) => Math.min(100, 100 * (1 - Math.pow(0.72, r))));
      const fan6 = rounds.map((r) => Math.min(100, 100 * (1 - Math.pow(0.45, r))));
      new Chart(gossipEl, {
        type: "bar",
        data: {
          labels: rounds.map((r) => "r" + r),
          datasets: [
            { label: "fan-out 3 · охват %", data: fan3, backgroundColor: "rgba(94, 224, 208, 0.45)" },
            { label: "fan-out 6 · охват %", data: fan6, backgroundColor: "rgba(120, 180, 255, 0.35)" },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { ticks: { color: muted, font: { size: 9 } }, grid: { display: false } },
            y: { min: 0, max: 100, ticks: { color: muted }, grid: { color: "rgba(120, 140, 180, 0.08)" } },
          },
          plugins: { legend: { labels: { color: muted, font: { size: 10 } } } },
        },
      });
    }

    const dough = document.getElementById("attackDoughnut");
    if (dough) {
      new Chart(dough, {
        type: "doughnut",
        data: {
          labels: ["Sybil / identity", "Eclipse / route", "Poison / bad data", "DoS / resource"],
          datasets: [
            {
              data: [32, 24, 22, 22],
              backgroundColor: [
                "rgba(94, 224, 208, 0.65)",
                "rgba(120, 180, 255, 0.55)",
                "rgba(200, 160, 255, 0.45)",
                "rgba(255, 120, 120, 0.4)",
              ],
              borderColor: "rgba(10, 12, 20, 0.9)",
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: "bottom", labels: { color: muted, font: { size: 9 }, boxWidth: 10 } },
          },
        },
      });
    }
  }

  function boot() {
    initGlitchText(document);
    const params = new URLSearchParams(window.location.search);
    const modalQ = params.get("modal");
    if (modalQ && MODALS[modalQ]) {
      window.setTimeout(() => openModal(modalQ), 400);
      try {
        const clean = window.location.pathname.endsWith("/") ? "index.html" : window.location.pathname || "index.html";
        window.history.replaceState({}, "", clean);
      } catch {
        /* file:// */
      }
    }
    initPreloader();
    initReadProgress();
    initCursorGlow();
    initNodeCounter();
    initReveal();
    initSmoothAnchors();
    initTopologyTable();
    initModals();
    initCommandPalette();
    initFab();
    initAccentCycle();
    initReadingTime();
    initBackToTop();
    initCopyCode();
    initMeshCore3D();
    initCliConsole();
    initNetworkCanvas();
    initRingCanvas();
    initAllCharts();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
