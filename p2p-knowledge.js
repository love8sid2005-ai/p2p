/**
 * Единая база знаний для тезиса P2P: шарды 3D, Q&A для Mesh-ассистента, квиз лаборатории.
 * Работает офлайн; ответы формируются из этой базы (не внешний LLM).
 */
(function () {
  "use strict";

  const meshNodes = {
    dht: {
      title: "DHT",
      body:
        "Распределённая хеш-таблица мапит ключ на ответственных узлов. Структурированные DHT (Kademlia, Chord) дают O(log N) хопов при равномерном распределении ID. Состояние: k-buckets или finger table; repair при join/leave.",
    },
    torrent: {
      title: "BitTorrent",
      body:
        "Рой на infohash: редкие куски, tit-for-tat, choking. Метаданные через .torrent/magnet; пиры — трекер, PEX, DHT get_peers. Data plane — куски файла; control — handshake и расписание запросов.",
    },
    gossip: {
      title: "Gossip",
      body:
        "Эпидемическое распространение: fan-out f за раунд, охват за O(log N) раундов при связном графе. Используется в членстве кластеров, GossipSub mesh, кэшах invalidation. Цена — дубликаты; rumor-mongering снижает их долю.",
    },
    nat: {
      title: "NAT / ICE",
      body:
        "STUN даёт reflexive адрес; ICE агрегирует host/srflx/relay. Hole punching для cone NAT; symmetric NAT часто требует TURN. В P2P latency первого байта сильно зависит от успеха direct path.",
    },
    sybil: {
      title: "Sybil",
      body:
        "Множество ложных личинок для перекоса маршрута или репутации. Контрмеры: PoW на nodeId, stake, социальные графы, ограничение коннектов с одного префикса. В открытом интернете полное устранение невозможно — только вероятностные гарантии.",
    },
    ipfs: {
      title: "IPFS",
      body:
        "Контент-адресация через CID; DAG блоков; Bitswap обменивает want/have. Провайдеры записей в DHT; pinning определяет, что не GC. Отличие от BT: один блок может шариться между многими DAG.",
    },
    quic: {
      title: "QUIC",
      body:
        "UDP + TLS 1.3 в пользовательском пространстве; независимые потоки без TCP HOL blocking. Подходит для мультиплексирования libp2p. Минус: блокировки UDP в части сетей; fallback на TCP.",
    },
    chord: {
      title: "Chord",
      body:
        "Кольцо идентификаторов; finger[i] = successor(n+2^i). Lookup жадными прыжками. Сложность O(log N) при корректных fingers; stabilize() и fix_fingers() поддерживают инварианты при churn.",
    },
    bitswap: {
      title: "Bitswap",
      body:
        "Протокол обмена блоками IPFS: ledgers байтов между пирами, приоритет редких CID, отказ при дисбалансе. Стимулирует отдачу без центрального банка.",
    },
    eclipse: {
      title: "Eclipse",
      body:
        "Изоляция узла вредоносным neighborhood: ложные маршруты, ложное время, фильтрация контента. Защита: случайные outgoing peers, разнообразные bootstraps, anchor connections к известным честным узлам.",
    },
  };

  const expertEntries = [
    {
      k: ["kademlia", "кадемлия", "xor", "bucket", "бакет"],
      a: "Kademlia хранит пиров в k-buckets по XOR-расстоянию от вашего nodeId. Lookup итеративно запрашивает α ближайших узлов и сужает кандидатов — типично O(log N) шагов.",
      modal: "proto-kademlia",
    },
    {
      k: ["chord", "корд", "finger", "кольцо", "successor"],
      a: "Chord — кольцо ID: у каждого узла successor и finger table на экспоненциальные смещения. Lookup прыгает по fingers к предшественнику ключа, затем по цепочке successor.",
      modal: "proto-chord",
    },
    {
      k: ["dht", "хеш-таблиц", "структурирован"],
      a: "DHT распределяет ответственность за ключи по узлам оверлея. Структурированные DHT дают предсказуемую сложность поиска; цена — repair при churn и уязвимость к eclipse при плохом bootstrap.",
      modal: "term-dht",
    },
    {
      k: ["торрент", "bittorrent", "bit torrent", "роя", "swarm", "piece", "куск"],
      a: "BitTorrent: рой на infohash, редкие куски first, tit-for-tat и choking регулируют отдачу. Метаданные — magnet/DHT/трекер; data plane — запросы кусков по расписанию.",
      modal: "proto-bt",
    },
    {
      k: ["magnet", "магнит", "btih", "infohash"],
      a: "Magnet-ссылка кодирует xt=urn:btih:… и опционально отображаемое имя, трекеры. Infohash идентифицирует набор файлов; без трекера пиры ищутся через DHT get_peers.",
      modal: "term-infohash",
    },
    {
      k: ["ipfs", "ипфс", "cid", "провайдер"],
      a: "IPFS адресует блоки через CID (мультихеш + codec). Bitswap меняет want/have; записи провайдеров кладут в DHT; pinning фиксирует, что не удалять при GC.",
      modal: "proto-merkle",
    },
    {
      k: ["bitswap", "битсвап", "want", "have"],
      a: "Bitswap ведёт per-peer ledgers байтов и приоритизирует редкие CID, чтобы стимулировать взаимный обмен без центрального банка.",
      modal: "term-bitswap",
    },
    {
      k: ["gossip", "госсип", "эпидем", "fan-out", "mesh"],
      a: "Gossip распространяет обновления с fan-out f за раунд; охват растёт быстро, но есть дубликаты. В libp2p GossipSub mesh настраивается GRAFT/PRUNE.",
      modal: "proto-gossip",
    },
    {
      k: ["nat", "стун", "stun", "turn", "айс", "ice", "пробой", "hole"],
      a: "NAT traversal: STUN узнаёт reflexive адрес, ICE перебирает кандидатов, hole punching для «конусных» NAT; симметричный NAT часто требует TURN-relay.",
      modal: "proto-nat",
    },
    {
      k: ["webrtc", "вебртс", "сигналинг", "datachannel"],
      a: "WebRTC DataChannel даёт браузерный P2P, но установление требует signaling (часто централизованного) и успешного ICE. Это гибрид модели.",
      modal: "stack-transport",
    },
    {
      k: ["libp2p", "либп2п", "noise", "yamux", "mplex"],
      a: "libp2p абстрагирует transport, security (Noise/TLS), muxing, discovery и pubsub. Один код может бежать поверх TCP/QUIC/WebRTC с разными модулями.",
      modal: "modern-stack",
    },
    {
      k: ["sybil", "сибил", "личинк", "идентичност"],
      a: "Sybil — множество подконтрольных личинок для перекоса DHT, голосований или репутации. Контрмеры: PoW, stake, соцграфы, лимиты по префиксам — всё вероятностно.",
      modal: "attack-sybil",
    },
    {
      k: ["eclipse", "эклипс", "изоляц", "сосед"],
      a: "Eclipse изолирует жертву вредоносным neighborhood, контролируя маршруты и виды сети. Лечится разнообразием исходящих коннектов и якорными честными пирами.",
      modal: "attack-eclipse",
    },
    {
      k: ["cap", "партиц", "консистент", "доступн"],
      a: "В P2P при partition нельзя одновременно иметь строгую глобальную консистентность и полную доступность. Практика: eventual consistency, CRDT, repair.",
      modal: "cap-p2p",
    },
    {
      k: ["churn", "чёрн", "отток", "repair", "стабилиз"],
      a: "Churn — интенсивность join/leave. Без фонового repair (stabilize, fix_fingers, анти-энтропия) инварианты DHT и репликации деградируют.",
      modal: "term-churn",
    },
    {
      k: ["crdt", "крдт", "конфликт"],
      a: "CRDT сходятся без центрального lock при задержках и partition — удобны для кооперативных P2P-редакторов и офлайн-режимов.",
      modal: "term-crdt",
    },
    {
      k: ["merkle", "меркл", "dag", "доказательств"],
      a: "Merkle DAG в IPFS связывает блоки хешами; общие поддеревья дедуплицируются; CID адресует подграф.",
      modal: "term-merkle",
    },
    {
      k: ["bep", "расширен", "клиент бт"],
      a: "BEP документируют расширения BitTorrent: DHT (BEP 5), magnet (BEP 9), uTP (BEP 29) и т.д. Клиенты заявляют поддержку через extension handshake.",
      modal: "bep-notes",
    },
    {
      k: ["utp", "udp", "ледбат", "ledbat"],
      a: "uTP (BEP 29) переносит идею низкоприоритетного фона на UDP, снижая влияние торрентов на интерактивный TCP.",
      modal: "term-utp",
    },
    {
      k: ["quic", "квик", "hol", "мультиплекс"],
      a: "QUIC мультиплексирует потоки над UDP с TLS 1.3, уменьшая head-of-line blocking относительно TCP. Часть сетей режет UDP.",
      modal: "stack-transport",
    },
    {
      k: ["overlay", "оверлей", "логическ"],
      a: "Overlay — логические рёбра P2P поверх IP: это установленные сессии между пирами, а не физические кабели.",
      modal: "term-overlay",
    },
    {
      k: ["incentive", "инсентив", "free-riding", "тит-фор-тат", "tit"],
      a: "Без стимулов пиры free-ride. BitTorrent использует tit-for-tat и choking; токены/stake — крайний экономический барьер для Sybil.",
      modal: "incentives",
    },
    {
      k: ["napster", "напстер", "индекс", "централ"],
      a: "Napster централизовал индекс метаданных — юридически и технически уязвимо. Урок: метаданные и маршруты должны быть распределены или content-addressed.",
      modal: "napster-deep",
    },
    {
      k: ["метрик", "latency", "задержк", "a/b", "измерен"],
      a: "Меряйте хвосты распределений (p95/p99), не только среднее; сравнивайте сценарии с контролируемым churn и достаточным числом прогонов RNG.",
      modal: "measure-deep",
    },
    {
      k: ["репликац", "эрasure", "r=", "фактор"],
      a: "Репликация r снижает вероятность потери при независимых отказах; erasure coding экономит объём при заданной устойчивости.",
      anchor: "#replication",
    },
    {
      k: ["приватн", "метаданн", "onion", "тор "],
      a: "P2P часто раскрывает peer IP и интересы по метаданным. Защита — микс-сети, приватные discovery, минимизация утечек в протоколе.",
      anchor: "#privacy",
    },
    {
      k: ["визуал", "график", "chart", "canvas"],
      a: "На главной странице — графики Chart.js и canvas-симуляции; они иллюстративные, не замена измерений на живой сети.",
      anchor: "#viz",
    },
    {
      k: ["лаборатор", "lab", "тест", "квиз", "обучен"],
      a: "Откройте страницу «Лаборатория»: квиз, игрушечный поиск по кольцу и калькулятор охвата gossip — без дублирования длинного текста с главной.",
      anchor: "lab.html",
    },
    {
      k: ["помощь", "help", "команды", "терминал", "p2psh", "консоль"],
      a: "Нижний терминал p2psh: команда help — полный список. Для свободных вопросов по теме используйте этот Mesh-ассистент (тот же движок ответов).",
    },
    {
      k: ["факт", "случайн", "интересн"],
      a: "Запросите «дай случайный факт» или нажмите ? в меню быстрых действий — подтянется факт из курса.",
    },
  ];

  const STOP = new Set([
    "и",
    "в",
    "во",
    "на",
    "что",
    "как",
    "для",
    "по",
    "с",
    "со",
    "из",
    "к",
    "у",
    "о",
    "об",
    "не",
    "ни",
    "ли",
    "же",
    "бы",
    "это",
    "то",
    "а",
    "или",
    "the",
    "a",
    "an",
    "is",
    "are",
    "what",
    "how",
    "why",
    "when",
  ]);

  function tokenize(s) {
    return s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length > 1 && !STOP.has(w));
  }

  function scoreEntry(ql, tokens, e) {
    let s = 0;
    for (const kw of e.k) {
      const k = kw.toLowerCase();
      if (ql.includes(k)) s += 6;
      else {
        for (const t of tokens) {
          if (k.includes(t) || t.includes(k)) s += 2;
        }
      }
    }
    return s;
  }

  function matchExpert(query) {
    const q = (query || "").trim();
    if (!q) {
      return {
        text: "Спросите про DHT, BitTorrent, NAT/WebRTC, Sybil, IPFS, gossip или откройте лабораторию на отдельной странице.",
        score: 0,
      };
    }
    const ql = q.toLowerCase();
    const tokens = tokenize(q);
    let best = null;
    let bestScore = 0;

    for (const e of expertEntries) {
      const sc = scoreEntry(ql, tokens, e);
      if (sc > bestScore) {
        bestScore = sc;
        best = e;
      }
    }

    for (const id of Object.keys(meshNodes)) {
      if (ql.includes(id)) {
        const n = meshNodes[id];
        const sc = 8 + (ql.includes(n.title.toLowerCase()) ? 4 : 0);
        if (sc > bestScore) {
          bestScore = sc;
          best = { a: n.title + ": " + n.body, k: [] };
        }
      }
    }

    if (best && bestScore >= 4) {
      return {
        text: best.a,
        score: bestScore,
        modal: best.modal,
        anchor: best.anchor,
      };
    }

    if (tokens.length) {
      let partial = null;
      let ps = 0;
      for (const e of expertEntries) {
        const sc = scoreEntry(ql, tokens, e);
        if (sc > ps) {
          ps = sc;
          partial = e;
        }
      }
      if (partial && ps >= 2) {
        return {
          text: partial.a + "\n\n(ответ по частичному совпадению ключевых слов — уточните формулировку для точности.)",
          score: ps,
          modal: partial.modal,
          anchor: partial.anchor,
        };
      }
    }

    return {
      text:
        "В моей локальной базе (материалы этого тезиса) нет точного совпадения. Попробуйте: «Kademlia», «Sybil», «NAT ICE», «BitTorrent куски», «IPFS CID» или перейдите на страницу «Лаборатория» для практики. Полноэкранные статьи — через модалки и разделы главной.",
      score: 0,
    };
  }

  const quiz = [
    {
      q: "Средняя сложность lookup в сбалансированной структурированной DHT при N узлах:",
      choices: ["O(1)", "O(log N)", "O(N)", "O(N²)"],
      correct: 1,
      explain: "Finger tables / k-buckets дают логарифмическое число хопов.",
    },
    {
      q: "XOR-метрика в Kademlia используется для:",
      choices: ["шифрования payload", "упорядочивания близости ID в пространстве ключей", "сжатия торрента", "верификации TLS"],
      correct: 1,
      explain: "Расстояние a⊕b задаёт, в какой bucket попадает пир.",
    },
    {
      q: "Tit-for-tat в BitTorrent в первую очередь борется с:",
      choices: ["Sybil в DHT", "free-riding / жадными личерами", "Eclipse атакой", "утечкой IP в WebRTC"],
      correct: 1,
      explain: "Стратегия наказывает тех, кто не отдаёт взамен.",
    },
    {
      q: "При symmetric NAT чаще всего нужен:",
      choices: ["только STUN", "TURN relay", "mDNS", "BGP"],
      correct: 1,
      explain: "Прямой hole punching часто невозможен без релея.",
    },
    {
      q: "CID в IPFS — это:",
      choices: ["случайный UUID", "самоописывающий идентификатор контента (codec + multihash)", "только SHA-256 файла", "порт TCP"],
      correct: 1,
      explain: "Адресация по содержимому, не по пути.",
    },
    {
      q: "Eclipse атака нацелена на:",
      choices: ["утечку торрента в DNS", "изоляцию узла вредоносным neighborhood", "подмену только TLS сертификата", "отключение CDN"],
      correct: 1,
      explain: "Жертва видит искажённый срез сети.",
    },
    {
      q: "Gossip с fan-out f за раунд при хорошей связности типично:",
      choices: ["достигает охвата за O(1) раунд", "распространяет сообщение за O(log N) раундов", "требует центральный брокер", "работает только в LAN"],
      correct: 1,
      explain: "Эпидемическая модель: экспоненциальный рост до насыщения.",
    },
    {
      q: "WebRTC DataChannel для установки соединения обычно требует:",
      choices: ["только UDP порт 443", "signaling вне канала + ICE кандидаты", "BGP full table", "NTP stratum 0"],
      correct: 1,
      explain: "Сигналинг часто централизован; дальше — P2P если ICE успешен.",
    },
    {
      q: "Chord finger[i] указывает на successor от:",
      choices: ["n + i", "(n + 2^i) mod 2^m", "хеша имени файла", "случайного bootstrap"],
      correct: 1,
      explain: "Экспоненциальные скачки по кольцу.",
    },
    {
      q: "Bitswap ledgers учитывают:",
      choices: ["только число файлов", "баланс байтов между пирами", "стоимость газа Ethereum", "TTL DNS"],
      correct: 1,
      explain: "Стимул к взаимной отдаче блоков.",
    },
    {
      q: "CAP в контексте partition в P2P обычно ведёт к:",
      choices: ["строгой линейной консистентности без компромиссов", "eventual consistency + repair / CRDT", "отказу от UDP", "обязательному blockchain"],
      correct: 1,
      explain: "Глобальная строгая консистентность и полная доступность одновременно недостижимы.",
    },
    {
      q: "Sybil-устойчивость в открытом интернете:",
      choices: ["доказуемо полная при любом DHT", "обычно вероятностная; экономические и PoW барьеры", "гарантируется NAT", "решается только IPv6"],
      correct: 1,
      explain: "Полностью исключить ложные личинки нельзя — снижают риск.",
    },
  ];

  window.P2PKnowledge = {
    meshNodes,
    expertEntries,
    quiz,
    matchExpert,
    tokenize,
  };
})();
