"use client";

import { useState, useEffect } from "react";
import Image from "next/image";

type Faction = "villager" | "werewolf" | "solo" | "couple" | "special";

interface Role {
  name: string;
  icon: string;
  subtitle: string;
  alignment: "good" | "evil" | "neutral";
  desc: string;
  faction: Faction;
}

const villagerRoles: Role[] = [
  {
    name: "Dân Làng",
    icon: "👤",
    subtitle: "Dân thường",
    alignment: "good",
    desc: "Nhân vật cơ bản nhất, không có khả năng đặc biệt ngoài việc quan sát, suy luận và thảo luận ban ngày để tìm ra Sói. Đây là lực lượng đông đảo nhất trong game.",
    faction: "villager",
  },
  {
    name: "Tiên Tri",
    icon: "🔮",
    subtitle: "Dân mạnh",
    alignment: "good",
    desc: "Mỗi đêm được quyền soi một người để biết họ thuộc phe Sói hay không. Đây là nhân vật quan trọng nhất của phe dân, giúp định hướng nghi ngờ và bảo vệ dân thường.",
    faction: "villager",
  },
  {
    name: "Bảo Vệ",
    icon: "🛡️",
    subtitle: "Dân thường",
    alignment: "good",
    desc: "Mỗi đêm được chọn một người để bảo vệ. Nếu người đó bị Sói cắn thì sẽ thoát chết. Tuy nhiên, Bảo vệ không thể bảo vệ cùng một người trong hai đêm liên tiếp.",
    faction: "villager",
  },
  {
    name: "Thợ Săn",
    icon: "🏹",
    subtitle: "Dân thường",
    alignment: "good",
    desc: "Nếu bị Sói giết hoặc bị treo cổ, Thợ săn có quyền chọn bắn chết một người đi cùng mình. Đây là vai trò tạo sự cân bằng, khiến Sói dè chừng khi tấn công.",
    faction: "villager",
  },
  {
    name: "Phù Thủy",
    icon: "🧪",
    subtitle: "Solo / Cân bằng",
    alignment: "neutral",
    desc: "Có 2 bình thuốc: 1 cứu người bị Sói cắn, 1 giết một người bất kỳ. Có thể dùng cả hai trong cùng một đêm hoặc để dành. Mỗi bình chỉ dùng được một lần trong game.",
    faction: "villager",
  },
  {
    name: "Thầy Tu",
    icon: "⛪",
    subtitle: "Dân thường",
    alignment: "good",
    desc: "Mỗi đêm có thể ban phước và bảo vệ 1 người, không cho Sói tấn công hoặc năng lực khác tác động. Một số bản chơi cho phép Thầy tu tự bảo vệ.",
    faction: "villager",
  },
  {
    name: "Già Làng",
    icon: "👴",
    subtitle: "Solo / Trụ cột",
    alignment: "neutral",
    desc: "Sở hữu khả năng đặc biệt: cần bị giết 2 lần mới chết (trừ khi bị Sói cắn + trúng thuốc độc của Phù thủy trong cùng một đêm). Già làng giúp tăng độ bền cho phe dân.",
    faction: "villager",
  },
  {
    name: "Cô Bé",
    icon: "👧",
    subtitle: "Dân đặc biệt",
    alignment: "good",
    desc: "Từ đêm thứ hai, có thể hé mắt nhìn khi Sói thức dậy. Nếu bị Sói phát hiện, Cô bé sẽ chết thay thế nạn nhân ban đầu.",
    faction: "villager",
  },
  {
    name: "Trưởng Làng",
    icon: "🎖️",
    subtitle: "Dân mạnh",
    alignment: "good",
    desc: "Lá phiếu của Trưởng làng được tính là 2 phiếu trong phiên tòa ban ngày. Vai trò giúp phe dân có lợi thế khi biểu quyết.",
    faction: "villager",
  },
  {
    name: "Thầy Đồng",
    icon: "👻",
    subtitle: "Dân mạnh",
    alignment: "neutral",
    desc: "Có thể giao tiếp với người chết và đôi khi hồi sinh một dân làng. Tuy nhiên, nếu hồi sinh trúng Sói thì sẽ gây bất lợi cho phe dân. Vai trò mang tính rủi ro cao.",
    faction: "villager",
  },
  {
    name: "Kẻ Báo Thù",
    icon: "⚔️",
    subtitle: "Dân mạnh (nâng cao)",
    alignment: "neutral",
    desc: "Nếu bị giết, có thể kéo theo một người khác cùng chết. Mang tính chất hi sinh, giúp phe dân có cơ hội hạ được Sói ngay cả khi mình bị loại.",
    faction: "villager",
  },
  {
    name: "Chàng Ngốc",
    icon: "🤡",
    subtitle: "Không phân loại",
    alignment: "neutral",
    desc: "Khi bị treo cổ sẽ không chết, nhưng mất quyền biểu quyết. Vẫn có thể tham gia thảo luận. Vai trò này dễ gây nhiễu, khiến phe dân nhầm lẫn.",
    faction: "villager",
  },
];

const werewolfRoles: Role[] = [
  {
    name: "Ma Sói Thường",
    icon: "🐺",
    subtitle: "Sói cơ bản",
    alignment: "evil",
    desc: "Ban đêm cùng đồng bọn chọn một người để giết. Ban ngày giả dạng dân làng và tìm cách thuyết phục, đánh lạc hướng Tiên tri và phe dân. Đây là lực lượng chính của phe Sói.",
    faction: "werewolf",
  },
  {
    name: "Sói Đầu Đàn",
    icon: "🐾",
    subtitle: "Sói đặc biệt",
    alignment: "evil",
    desc: "Có quyền quyết định cuối cùng khi phe Sói phân vân về mục tiêu tấn công. Sói đầu đàn thường được quản trò gọi dậy trước để các Sói khác nhận biết.",
    faction: "werewolf",
  },
  {
    name: "Sói Con",
    icon: "🐶",
    subtitle: "Sói đặc biệt",
    alignment: "evil",
    desc: "Khi bị giết, đêm tiếp theo Sói sẽ được cắn 2 người thay vì 1. Đây là vai trò tạo sự kịch tính, khiến phe dân phải dè chừng khi xử tử nhầm.",
    faction: "werewolf",
  },
  {
    name: "Sói Nguyền",
    icon: "🌑",
    subtitle: "Sói biến thể",
    alignment: "evil",
    desc: "Ban đầu mang danh nghĩa dân làng, nhưng nếu bị Sói cắn sẽ lập tức trở thành Ma Sói và gia nhập phe Sói. Là vai trò hai mặt, dễ gây rối loạn niềm tin trong phe dân.",
    faction: "werewolf",
  },
  {
    name: "Sói Phù Thủy",
    icon: "🧙",
    subtitle: "Sói nâng cao",
    alignment: "evil",
    desc: "Ngoài khả năng cắn cùng Sói, có thể sử dụng ma thuật để gây nhiễu, ví dụ như làm người khác mất khả năng trong một đêm.",
    faction: "werewolf",
  },
  {
    name: "Sói Ẩn Mình",
    icon: "🌫️",
    subtitle: "Sói đặc biệt",
    alignment: "evil",
    desc: "Có khả năng tránh bị soi bởi Tiên tri trong một số lượt. Đây là nhân vật 'tàng hình' giúp phe Sói tồn tại lâu hơn.",
    faction: "werewolf",
  },
  {
    name: "Sói Hóa Sói",
    icon: "🔄",
    subtitle: "Sói nâng cao",
    alignment: "evil",
    desc: "Có thể 'hóa sói' một dân làng khác để biến họ thành đồng minh. Vai trò này cực mạnh nếu xuất hiện trong nhóm đông.",
    faction: "werewolf",
  },
  {
    name: "Sói Câm Lặng",
    icon: "🤐",
    subtitle: "Sói đặc biệt",
    alignment: "evil",
    desc: "Vẫn đi săn cùng Sói bình thường, nhưng ban ngày không được nói hoặc chỉ nói hạn chế. Thường dùng để tăng tính thử thách và làm trò chơi kịch tính hơn.",
    faction: "werewolf",
  },
];

const soloRoles: Role[] = [
  {
    name: "Cupid (Thần Tình Yêu)",
    icon: "💘",
    subtitle: "Solo tạo liên minh",
    alignment: "neutral",
    desc: "Ngay đêm đầu tiên, Cupid chọn 2 người chơi trở thành 'cặp đôi yêu nhau'. Nếu một trong hai người chết thì người còn lại cũng sẽ chết theo. Nếu cặp đôi thuộc hai phe khác nhau, họ sẽ trở thành một phe riêng.",
    faction: "solo",
  },
  {
    name: "Kẻ Thổi Sáo",
    icon: "🎵",
    subtitle: "Solo khống chế",
    alignment: "neutral",
    desc: "Mỗi đêm được chọn 2 người để 'ru ngủ'. Khi tất cả người chơi còn sống đều bị ru ngủ, Kẻ thổi sáo lập tức thắng. Đây là vai trò khó chơi nhưng cực kỳ thú vị.",
    faction: "solo",
  },
  {
    name: "Kẻ Ăn Trộm",
    icon: "🎭",
    subtitle: "Solo thay vai",
    alignment: "neutral",
    desc: "Ban đầu nhận 2 lá bài úp của những người không tham gia. Trước khi game bắt đầu, Kẻ ăn trộm phải chọn 1 trong 2 lá để 'hóa thân' thành vai trò đó. Rất may rủi.",
    faction: "solo",
  },
  {
    name: "Người Sói Trắng",
    icon: "🐺",
    subtitle: "Solo phản bội",
    alignment: "evil",
    desc: "Mỗi đêm cùng dậy với Sói, nhưng cách đêm lại được quyền giết thêm một Sói khác. Người Sói trắng chiến thắng khi là người sống sót cuối cùng.",
    faction: "solo",
  },
  {
    name: "Kẻ Báo Mộng",
    icon: "💤",
    subtitle: "Solo huyền bí",
    alignment: "neutral",
    desc: "Mỗi đêm có thể gieo một 'giấc mơ' vào người chơi, khiến họ hành động nhầm lẫn vào ngày hôm sau. Ít phổ biến nhưng mang tính giải trí cao.",
    faction: "solo",
  },
  {
    name: "Người Sói Hóa Hình",
    icon: "🎪",
    subtitle: "Solo đặc biệt",
    alignment: "neutral",
    desc: "Có thể giả dạng một người chết bất kỳ để đánh lạc hướng phe dân. Nếu chơi bản nâng cao, có thể 'cướp thân phận' và thay thế hoàn toàn người đã chết.",
    faction: "solo",
  },
];

const coupleInfo = {
  title: "Phe Cặp Đôi (Lovers)",
  desc: "Phe Cặp đôi không phải là một vai trò cụ thể, mà là trạng thái đặc biệt được tạo ra từ lá bài Cupid trong đêm đầu tiên. Khi Cupid chỉ định, hai người sẽ trở thành người yêu và gắn bó số phận với nhau.",
  types: [
    {
      name: "Cùng Phe",
      icon: "💑",
      desc: "Hai người cùng phe chia sẻ số phận. Nếu một người chết, người kia cũng chết ngay lập tức. Thắng khi phe gốc của họ thắng.",
    },
    {
      name: "Khác Phe",
      icon: "💔",
      desc: "Cặp đôi tách ra thành phe riêng. Phải tìm cách sinh tồn đến cuối cùng. Thắng khi cả hai là 2 người sống sót cuối cùng — kịch bản 'Romeo & Juliet' của Ma Sói!",
    },
  ],
};

const playerSetups = [
  {
    count: "8–9",
    roles: "1 Tiên Tri, 1 Bảo Vệ, 2 Sói, 4–5 Dân Làng",
  },
  {
    count: "10–11",
    roles: "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 3 Sói, 4–5 Dân Làng",
  },
  {
    count: "12–13",
    roles: "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 1 Cupid, 3 Sói, 5–6 Dân Làng",
  },
  {
    count: "14",
    roles:
      "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 1 Cupid, 1 Phù Thủy, 3 Sói, 5 Dân Làng, 1 Phản Bội",
  },
  {
    count: "15",
    roles:
      "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 1 Cupid, 1 Phù Thủy, 4 Sói, 6 Dân Làng",
  },
  {
    count: "16",
    roles:
      "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 1 Cupid, 1 Phù Thủy, 1 Già Làng, 4 Sói, 6 Dân Làng",
  },
  {
    count: "17",
    roles:
      "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 1 Cupid, 1 Phù Thủy, 1 Già Làng, 1 Thổi Sáo, 4 Sói, 6 Dân Làng",
  },
  {
    count: "18",
    roles:
      "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 1 Cupid, 1 Phù Thủy, 1 Già Làng, 1 Thổi Sáo, 1 Ăn Trộm, 4 Sói, 6 Dân Làng",
  },
];

const callingOrder = [
  {
    name: "Ma Sói",
    desc: "Gọi sói thức dậy và cùng cắn một người. Nếu có Sói con hoặc Sói đầu đàn thì gọi trước, sau đó mới gọi tất cả sói.",
  },
  {
    name: "Bảo Vệ",
    desc: "Nếu bảo vệ chọn đúng người bị sói cắn thì coi như trong đêm không ai chết.",
  },
  {
    name: "Phù Thủy",
    desc: "Quản trò thông báo cho phù thủy biết người bị cắn. Phù thủy quyết định cứu hoặc giết.",
  },
  {
    name: "Sói Nguyền",
    desc: "Kẻ bị nguyền (nếu đã bị cắn) sẽ trở thành Sói và gia nhập phe Sói.",
  },
  {
    name: "Tiên Tri",
    desc: "Soi một người để biết danh tính thật. Quản trò ra hiệu cho Tiên tri biết kết quả.",
  },
  {
    name: "Các chức năng khác",
    desc: "Thần Tình yêu (Cupid), Thổi Sáo, và các vai trò đặc biệt khác nếu có trong game.",
  },
];

export default function RulePage() {
  const [activeFaction, setActiveFaction] = useState<Faction>("villager");
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 400);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const factionTabs: { key: Faction; label: string; icon: string }[] = [
    { key: "villager", label: "Phe Dân Làng", icon: "📖" },
    { key: "werewolf", label: "Phe Ma Sói", icon: "🐺" },
    { key: "solo", label: "Phe Solo", icon: "🎭" },
    { key: "couple", label: "Phe Cặp Đôi", icon: "👫" },
  ];

  const getRolesByFaction = (faction: Faction): Role[] => {
    switch (faction) {
      case "villager":
        return villagerRoles;
      case "werewolf":
        return werewolfRoles;
      case "solo":
        return soloRoles;
      default:
        return [];
    }
  };

  return (
    <>
      {/* NAVBAR */}
      <header className="nav-header">
        <div className="nav-content">
          <a href="/" className="nav-logo">
            <span className="wolf-icon">🐺</span>
            TGame: Ma Sói
          </a>
          <button
            className="nav-toggle"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            aria-label="Toggle menu"
          >
            {mobileNavOpen ? "✕" : "☰"}
          </button>
          <nav className={`nav-links ${mobileNavOpen ? "open" : ""}`}>
            <a href="/" onClick={() => setMobileNavOpen(false)}>Trang Chủ</a>
            <a href="#tong-quan" onClick={() => setMobileNavOpen(false)}>Tổng Quan</a>
            <a href="#luat-choi" onClick={() => setMobileNavOpen(false)}>Luật Chơi</a>
            <a href="#vai-tro" onClick={() => setMobileNavOpen(false)}>Vai Trò</a>
            <a href="#sap-xep" onClick={() => setMobileNavOpen(false)}>Sắp Xếp</a>
            <a href="#quan-tro" onClick={() => setMobileNavOpen(false)}>Quản Trò</a>
          </nav>
        </div>
      </header>

      {/* HERO */}
      <section className="hero-section">
        <Image
          className="hero-bg-image"
          src="/hero-banner.png"
          alt="Ma Sói Hero"
          fill
          priority
          style={{ objectFit: "cover" }}
        />
        <div className="hero-overlay" />
        <div className="hero-content">
          <span className="hero-badge">Board Game Quốc Dân</span>
          <h1 className="hero-title">
            Hướng Dẫn Chơi
            <br />
            Ma Sói
          </h1>
          <p className="hero-subtitle">
            Cẩm nang chi tiết từ A-Z cho người mới bắt đầu. Khám phá luật chơi,
            các phe phái, vai trò và chiến thuật để trở thành người chơi xuất
            sắc nhất!
          </p>
          <a href="#tong-quan" className="hero-cta">
            Khám Phá Ngay ↓
          </a>
        </div>
        <div className="hero-scroll-indicator">⌄</div>
      </section>

      {/* MAIN CONTENT */}
      <div className="main-content">
        {/* ===== TỔNG QUAN ===== */}
        <section className="content-section" id="tong-quan">
          <div className="section-header">
            <span className="section-icon">🎲</span>
            <h2 className="section-title">
              Tổng Quan Về Ma Sói
            </h2>
            <p className="section-subtitle">
              Game của những cuộc đấu trí, lươn lẹo và kịch tính
            </p>
          </div>

          <div className="overview-card">
            <p className="overview-text">
              <strong>Ma Sói</strong> (tên gốc là{" "}
              <em>The Werewolves of Millers Hollow</em>) là một game board game
              nhập vai rất được ưa chuộng, có thể chơi từ{" "}
              <strong>5 đến 47 người</strong>. Trò chơi chia làm hai phe chính:{" "}
              <strong>Dân Làng</strong> và <strong>Ma Sói</strong>. Nhiệm vụ của
              mỗi phe hoàn toàn đối lập nhau, tạo nên những màn đấu trí cực kỳ
              căng thẳng và kịch tính.
            </p>
            <p className="overview-text" style={{ marginTop: 16 }}>
              Game diễn ra theo hai giai đoạn luân phiên:{" "}
              <strong>Ban Đêm</strong> và <strong>Ban Ngày</strong>, được điều
              khiển bởi một người gọi là <strong>Quản Trò</strong>.
            </p>
            <div className="highlight-box">
              <div className="highlight-item">
                <span className="icon">🏘️</span>
                <div className="label">Phe Dân Làng</div>
                <div className="desc">
                  Tìm ra Ma Sói và tiêu diệt chúng bằng cách treo cổ vào ban
                  ngày
                </div>
              </div>
              <div className="highlight-item">
                <span className="icon">🐺</span>
                <div className="label">Phe Ma Sói</div>
                <div className="desc">
                  Cắn hết Dân Làng hoặc đạt số lượng bằng phe Dân để giành
                  chiến thắng
                </div>
              </div>
              <div className="highlight-item">
                <span className="icon">🎭</span>
                <div className="label">Phe Thứ Ba</div>
                <div className="desc">
                  Đạt mục tiêu riêng — sống sót cuối cùng hoặc hoàn thành nhiệm
                  vụ đặc biệt
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===== LUẬT CHƠI ===== */}
        <section className="content-section" id="luat-choi">
          <div className="section-header">
            <span className="section-icon">📜</span>
            <h2 className="section-title">
              Luật Chơi Cơ Bản
            </h2>
            <p className="section-subtitle">
              Hiểu nhanh để vào game ngay!
            </p>
          </div>

          <div className="phase-timeline">
            {/* Đêm đầu tiên */}
            <div className="phase-item night">
              <div className="phase-card">
                <span className="phase-label night">🌙 Ban Đêm</span>
                <h3 className="phase-title">
                  Đêm Đầu Tiên: Bí Mật Bắt Đầu
                </h3>
                <div className="phase-desc">
                  <p>
                    Tất cả người chơi nhắm mắt lại &quot;đi ngủ&quot;. Quản Trò
                    lần lượt gọi các nhân vật có chức năng đặc biệt dậy để thực
                    hiện nhiệm vụ của mình trong im lặng.
                  </p>
                  <ul>
                    <li>
                      Quản Trò gọi: &quot;Sói ơi, dậy đi!&quot;. Những người
                      được giao vai trò Sói sẽ mở mắt và nhận diện nhau. Sau
                      đó, họ thống nhất và chỉ tay vào một người để
                      &quot;cắn&quot;.
                    </li>
                    <li>
                      Tiếp theo, Quản Trò sẽ gọi Tiên Tri, Phù Thủy, Bảo Vệ…
                      dậy để thực hiện hành động. Sau mỗi lượt, người chơi nhắm
                      mắt lại.
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Ngày đầu tiên */}
            <div className="phase-item day">
              <div className="phase-card">
                <span className="phase-label day">☀️ Ban Ngày</span>
                <h3 className="phase-title">
                  Ngày Đầu Tiên: Biện Hộ & Tranh Luận
                </h3>
                <div className="phase-desc">
                  <p>
                    Quản Trò hô: &quot;Trời sáng rồi!&quot;. Mọi người mở mắt
                    và Quản Trò thông báo ai đã &quot;chết&quot; trong đêm.
                  </p>
                  <ul>
                    <li>
                      Tất cả những người còn sống cùng thảo luận để tìm ra ai là
                      Ma Sói.
                    </li>
                    <li>
                      Phe Sói sẽ cố gắng giả làm Dân Làng, đổ lỗi cho người
                      khác và đánh lạc hướng.
                    </li>
                    <li>
                      Sau thời gian bàn luận, mọi người bỏ phiếu để treo cổ một
                      người nghi ngờ. Người bị chọn có thời gian ngắn để tự biện
                      hộ trước khi bị loại.
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Các đêm và ngày tiếp theo */}
            <div className="phase-item">
              <div className="phase-card">
                <span className="phase-label repeat">🔄 Lặp Lại</span>
                <h3 className="phase-title">
                  Các Đêm Và Ngày Tiếp Theo
                </h3>
                <div className="phase-desc">
                  <p>
                    Quy trình sẽ lặp lại. Quản Trò tiếp tục gọi các vai trò đặc
                    biệt dậy và thông báo người chết mỗi ngày. Phiên tòa xét xử
                    để tìm ra Ma Sói vẫn tiếp tục cho đến khi game kết thúc.
                  </p>
                  <ul>
                    <li>
                      <strong>Phe Dân thắng:</strong> Khi tất cả Ma Sói bị treo
                      cổ.
                    </li>
                    <li>
                      <strong>Phe Sói thắng:</strong> Khi số Sói bằng hoặc nhiều
                      hơn số Dân còn sống.
                    </li>
                    <li>
                      <strong>Phe Thứ Ba thắng:</strong> Khi hoàn thành điều
                      kiện đặc biệt riêng.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===== VAI TRÒ ===== */}
        <section className="content-section" id="vai-tro">
          <div className="section-header">
            <span className="section-icon">🎭</span>
            <h2 className="section-title">
              Các Phe & Vai Trò
            </h2>
            <p className="section-subtitle">
              Sự đa dạng vai trò tạo nên sự hấp dẫn cho Ma Sói
            </p>
          </div>

          {/* Faction Tabs */}
          <div className="faction-tabs">
            {factionTabs.map((tab) => (
              <button
                key={tab.key}
                className={`faction-tab ${activeFaction === tab.key ? "active" : ""}`}
                onClick={() => setActiveFaction(tab.key)}
              >
                <span>{tab.icon}</span>
                {tab.label}
              </button>
            ))}
          </div>

          {/* Villager / Werewolf / Solo panels */}
          {(["villager", "werewolf", "solo"] as Faction[]).map((fKey) => (
            <div
              key={fKey}
              className={`faction-panel ${activeFaction === fKey ? "active" : ""}`}
            >
              <div className="roles-grid">
                {getRolesByFaction(fKey).map((role, idx) => (
                  <div
                    key={idx}
                    className={`role-card ${role.faction}`}
                    style={{
                      animationDelay: `${idx * 0.05}s`,
                    }}
                  >
                    <div className="role-card-header">
                      <div className="role-icon">{role.icon}</div>
                      <div>
                        <div className="role-name">{role.name}</div>
                        <div className="role-subtitle">{role.subtitle}</div>
                      </div>
                      <span
                        className={`role-badge ${role.alignment}`}
                        style={{ marginLeft: "auto" }}
                      >
                        {role.alignment === "good"
                          ? "Thiện"
                          : role.alignment === "evil"
                            ? "Ác"
                            : "Trung Lập"}
                      </span>
                    </div>
                    <p className="role-desc">{role.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Couple panel */}
          <div
            className={`faction-panel ${activeFaction === "couple" ? "active" : ""}`}
          >
            <div className="overview-card" style={{ marginBottom: 24 }}>
              <p className="overview-text">{coupleInfo.desc}</p>
            </div>
            <div className="roles-grid">
              {coupleInfo.types.map((type, idx) => (
                <div key={idx} className="role-card couple">
                  <div className="role-card-header">
                    <div className="role-icon">{type.icon}</div>
                    <div>
                      <div className="role-name">Cặp Đôi {type.name}</div>
                      <div className="role-subtitle">Trạng thái đặc biệt</div>
                    </div>
                  </div>
                  <p className="role-desc">{type.desc}</p>
                </div>
              ))}
            </div>

            <div className="tip-box">
              <div className="tip-title">💡 Lưu ý đặc biệt</div>
              <p>
                Khi một người trong cặp chết (do treo cổ, bị Sói cắn, hoặc Phù
                thủy giết), người kia cũng chết ngay sau đó. Yếu tố này khiến
                cả làng thường phải cân nhắc trước khi loại bỏ ai, vì có thể
                kéo theo một nhân vật quan trọng khác.
              </p>
            </div>
          </div>
        </section>

        {/* ===== SẮP XẾP VAI TRÒ ===== */}
        <section className="content-section" id="sap-xep">
          <div className="section-header">
            <span className="section-icon">📊</span>
            <h2 className="section-title">
              Sắp Xếp Vai Trò
            </h2>
            <p className="section-subtitle">
              Gợi ý xếp vai trò theo số lượng người chơi
            </p>
          </div>

          <div className="player-table-wrapper">
            <table className="player-table">
              <thead>
                <tr>
                  <th>Số Người</th>
                  <th>Vai Trò Gợi Ý</th>
                </tr>
              </thead>
              <tbody>
                {playerSetups.map((setup, idx) => (
                  <tr key={idx}>
                    <td>
                      <span className="player-count-badge">{setup.count}</span>
                    </td>
                    <td>{setup.roles}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="tip-box">
            <div className="tip-title">💡 Mẹo hay</div>
            <p>
              Càng đông người chơi thì càng nên thêm nhiều vai đặc biệt để tăng
              sự kịch tính:
            </p>
            <ul>
              <li>
                Nhóm nhỏ (8–9 người): Giữ vai trò cơ bản để dễ nhập cuộc
              </li>
              <li>
                Nhóm vừa (10–13 người): Thêm Thợ Săn, Cupid cho hấp dẫn hơn
              </li>
              <li>
                Nhóm lớn (14–18 người): Thêm Phù Thủy, Già Làng, Thổi Sáo…
                để game kịch tính tối đa
              </li>
            </ul>
          </div>
        </section>

        {/* ===== QUẢN TRÒ ===== */}
        <section className="content-section" id="quan-tro">
          <div className="section-header">
            <span className="section-icon">📋</span>
            <h2 className="section-title">
              Thứ Tự Gọi Của Quản Trò
            </h2>
            <p className="section-subtitle">
              Đảm bảo game diễn ra mượt mà và không bị lộ thông tin
            </p>
          </div>

          <div className="order-list">
            {callingOrder.map((item, idx) => (
              <div key={idx} className="order-item">
                <span className="order-number">{idx + 1}</span>
                <div className="order-content">
                  <h4>{item.name}</h4>
                  <p>{item.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="tip-box">
            <div className="tip-title">📝 Cách ghi chú để không bị quên</div>
            <ul>
              <li>
                Liệt kê các vai trò được chọn trong game (trừ Dân làng vì Dân
                làng không được gọi dậy ban đêm)
              </li>
              <li>
                Khi gọi một chức năng, quản trò ghi ngay tên người mang chức
                năng đó bên cạnh. Ví dụ: Sói – A, B | Bảo vệ – C
              </li>
              <li>
                Khi chức năng được sử dụng, ghi chú lại để dễ theo dõi sự kiện
                xảy ra trong đêm
              </li>
              <li>
                Nếu một người chơi có chức năng đã chết, quản trò vẫn phải gọi
                tên chức năng đó để tránh làm lộ vai trò
              </li>
            </ul>
          </div>
        </section>
      </div>

      {/* FOOTER */}
      <footer className="site-footer">
        <div className="footer-content">
          <div className="footer-logo">🐺 TGame: Ma Sói</div>
          <p className="footer-text">
            Cẩm nang hướng dẫn chơi Ma Sói từ A-Z cho người mới bắt đầu
          </p>
          <div className="footer-links">
            <a href="/">Trang Chủ</a>
            <a href="#tong-quan">Tổng Quan</a>
            <a href="#luat-choi">Luật Chơi</a>
            <a href="#vai-tro">Vai Trò</a>
            <a href="#sap-xep">Sắp Xếp</a>
            <a href="#quan-tro">Quản Trò</a>
          </div>
        </div>
      </footer>

      {/* Back to Top */}
      <button
        className={`back-to-top ${showBackToTop ? "visible" : ""}`}
        onClick={scrollToTop}
        aria-label="Back to top"
      >
        ↑
      </button>
    </>
  );
}
