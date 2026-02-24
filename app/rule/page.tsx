"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import {
  type Faction,
  villagerRoles,
  werewolfRoles,
  soloRoles,
  coupleInfo,
  playerSetups,
  callingOrder,
  factionTabs,
  getRolesByFaction,
} from "@/lib/ruleData";

export default function RulePage() {
  const [activeFaction, setActiveFaction] = useState<Faction>("villager");
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => setShowBackToTop(window.scrollY > 400);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  return (
    <>
      {/* NAVBAR */}
      <Header />

      {/* HERO */}
      <section className="hero-section">
        <Image className="hero-bg-image" src="/hero-banner.png" alt="Ma Sói Hero" fill priority style={{ objectFit: "cover" }} />
        <div className="hero-overlay" />
        <div className="hero-content">
          <span className="hero-badge">Board Game Quốc Dân</span>
          <h1 className="hero-title">Hướng Dẫn Chơi<br />Ma Sói</h1>
          <p className="hero-subtitle">
            Cẩm nang chi tiết từ A-Z cho người mới bắt đầu. Khám phá luật chơi, các phe phái, vai trò và chiến thuật để trở thành người chơi xuất sắc nhất!
          </p>
          <a href="#tong-quan" className="hero-cta">Khám Phá Ngay ↓</a>
        </div>
        <div className="hero-scroll-indicator">⌄</div>
      </section>

      {/* MAIN CONTENT */}
      <div className="main-content">
        {/* ===== TỔNG QUAN ===== */}
        <section className="content-section" id="tong-quan">
          <div className="section-header">
            <span className="section-icon">🎲</span>
            <h2 className="section-title">Tổng Quan Về Ma Sói</h2>
            <p className="section-subtitle">Game của những cuộc đấu trí, lươn lẹo và kịch tính</p>
          </div>
          <div className="overview-card">
            <p className="overview-text">
              <strong>Ma Sói</strong> (tên gốc là <em>The Werewolves of Millers Hollow</em>) là một game board game nhập vai rất được ưa chuộng, có thể chơi từ <strong>5 đến 47 người</strong>. Trò chơi chia làm hai phe chính: <strong>Dân Làng</strong> và <strong>Ma Sói</strong>. Nhiệm vụ của mỗi phe hoàn toàn đối lập nhau, tạo nên những màn đấu trí cực kỳ căng thẳng và kịch tính.
            </p>
            <p className="overview-text" style={{ marginTop: 16 }}>
              Game diễn ra theo hai giai đoạn luân phiên: <strong>Ban Đêm</strong> và <strong>Ban Ngày</strong>, được điều khiển bởi một người gọi là <strong>Quản Trò</strong>.
            </p>
            <div className="highlight-box">
              <div className="highlight-item">
                <span className="icon">🏘️</span>
                <div className="label">Phe Dân Làng</div>
                <div className="desc">Tìm ra Ma Sói và tiêu diệt chúng bằng cách treo cổ vào ban ngày</div>
              </div>
              <div className="highlight-item">
                <span className="icon">🐺</span>
                <div className="label">Phe Ma Sói</div>
                <div className="desc">Cắn hết Dân Làng hoặc đạt số lượng bằng phe Dân để giành chiến thắng</div>
              </div>
              <div className="highlight-item">
                <span className="icon">🎭</span>
                <div className="label">Phe Thứ Ba</div>
                <div className="desc">Đạt mục tiêu riêng — sống sót cuối cùng hoặc hoàn thành nhiệm vụ đặc biệt</div>
              </div>
            </div>
          </div>
        </section>

        {/* ===== LUẬT CHƠI ===== */}
        <section className="content-section" id="luat-choi">
          <div className="section-header">
            <span className="section-icon">📜</span>
            <h2 className="section-title">Luật Chơi Cơ Bản</h2>
            <p className="section-subtitle">Hiểu nhanh để vào game ngay!</p>
          </div>
          <div className="phase-timeline">
            <div className="phase-item night">
              <div className="phase-card">
                <span className="phase-label night">🌙 Ban Đêm</span>
                <h3 className="phase-title">Đêm Đầu Tiên: Bí Mật Bắt Đầu</h3>
                <div className="phase-desc">
                  <p>Tất cả người chơi nhắm mắt lại &quot;đi ngủ&quot;. Quản Trò lần lượt gọi các nhân vật có chức năng đặc biệt dậy để thực hiện nhiệm vụ của mình trong im lặng.</p>
                  <ul>
                    <li>Quản Trò gọi: &quot;Sói ơi, dậy đi!&quot;. Những người được giao vai trò Sói sẽ mở mắt và nhận diện nhau. Sau đó, họ thống nhất và chỉ tay vào một người để &quot;cắn&quot;.</li>
                    <li>Tiếp theo, Quản Trò sẽ gọi Tiên Tri, Phù Thủy, Bảo Vệ… dậy để thực hiện hành động. Sau mỗi lượt, người chơi nhắm mắt lại.</li>
                  </ul>
                </div>
              </div>
            </div>
            <div className="phase-item day">
              <div className="phase-card">
                <span className="phase-label day">☀️ Ban Ngày</span>
                <h3 className="phase-title">Ngày Đầu Tiên: Biện Hộ &amp; Tranh Luận</h3>
                <div className="phase-desc">
                  <p>Quản Trò hô: &quot;Trời sáng rồi!&quot;. Mọi người mở mắt và Quản Trò thông báo ai đã &quot;chết&quot; trong đêm.</p>
                  <ul>
                    <li>Tất cả những người còn sống cùng thảo luận để tìm ra ai là Ma Sói.</li>
                    <li>Phe Sói sẽ cố gắng giả làm Dân Làng, đổ lỗi cho người khác và đánh lạc hướng.</li>
                    <li>Sau thời gian bàn luận, mọi người bỏ phiếu để treo cổ một người nghi ngờ. Người bị chọn có thời gian ngắn để tự biện hộ trước khi bị loại.</li>
                  </ul>
                </div>
              </div>
            </div>
            <div className="phase-item">
              <div className="phase-card">
                <span className="phase-label repeat">🔄 Lặp Lại</span>
                <h3 className="phase-title">Các Đêm Và Ngày Tiếp Theo</h3>
                <div className="phase-desc">
                  <p>Quy trình sẽ lặp lại. Quản Trò tiếp tục gọi các vai trò đặc biệt dậy và thông báo người chết mỗi ngày. Phiên tòa xét xử để tìm ra Ma Sói vẫn tiếp tục cho đến khi game kết thúc.</p>
                  <ul>
                    <li><strong>Phe Dân thắng:</strong> Khi tất cả Ma Sói bị treo cổ.</li>
                    <li><strong>Phe Sói thắng:</strong> Khi số Sói bằng hoặc nhiều hơn số Dân còn sống.</li>
                    <li><strong>Phe Thứ Ba thắng:</strong> Khi hoàn thành điều kiện đặc biệt riêng.</li>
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
            <h2 className="section-title">Các Phe &amp; Vai Trò</h2>
            <p className="section-subtitle">Sự đa dạng vai trò tạo nên sự hấp dẫn cho Ma Sói</p>
          </div>
          <div className="faction-tabs">
            {factionTabs.map((tab) => (
              <button key={tab.key} className={`faction-tab ${activeFaction === tab.key ? "active" : ""}`} onClick={() => setActiveFaction(tab.key)}>
                <span>{tab.icon}</span> {tab.label}
              </button>
            ))}
          </div>
          {(["villager", "werewolf", "solo"] as Faction[]).map((fKey) => (
            <div key={fKey} className={`faction-panel ${activeFaction === fKey ? "active" : ""}`}>
              <div className="roles-grid">
                {getRolesByFaction(fKey).map((role, idx) => (
                  <div key={idx} className={`role-card ${role.faction}`} style={{ animationDelay: `${idx * 0.05}s` }}>
                    <div className="role-card-header">
                      <div className="role-icon">{role.icon}</div>
                      <div>
                        <div className="role-name">{role.name}</div>
                        <div className="role-subtitle">{role.subtitle}</div>
                      </div>
                      <span className={`role-badge ${role.alignment}`} style={{ marginLeft: "auto" }}>
                        {role.alignment === "good" ? "Thiện" : role.alignment === "evil" ? "Ác" : "Trung Lập"}
                      </span>
                    </div>
                    <p className="role-desc">{role.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className={`faction-panel ${activeFaction === "couple" ? "active" : ""}`}>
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
              <p>Khi một người trong cặp chết (do treo cổ, bị Sói cắn, hoặc Phù thủy giết), người kia cũng chết ngay sau đó. Yếu tố này khiến cả làng thường phải cân nhắc trước khi loại bỏ ai, vì có thể kéo theo một nhân vật quan trọng khác.</p>
            </div>
          </div>
        </section>

        {/* ===== SẮP XẾP VAI TRÒ ===== */}
        <section className="content-section" id="sap-xep">
          <div className="section-header">
            <span className="section-icon">📊</span>
            <h2 className="section-title">Sắp Xếp Vai Trò</h2>
            <p className="section-subtitle">Gợi ý xếp vai trò theo số lượng người chơi</p>
          </div>
          <div className="player-table-wrapper">
            <table className="player-table">
              <thead><tr><th>Số Người</th><th>Vai Trò Gợi Ý</th></tr></thead>
              <tbody>
                {playerSetups.map((setup, idx) => (
                  <tr key={idx}><td><span className="player-count-badge">{setup.count}</span></td><td>{setup.roles}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="tip-box">
            <div className="tip-title">💡 Mẹo hay</div>
            <p>Càng đông người chơi thì càng nên thêm nhiều vai đặc biệt để tăng sự kịch tính:</p>
            <ul>
              <li>Nhóm nhỏ (8–9 người): Giữ vai trò cơ bản để dễ nhập cuộc</li>
              <li>Nhóm vừa (10–13 người): Thêm Thợ Săn, Cupid cho hấp dẫn hơn</li>
              <li>Nhóm lớn (14–18 người): Thêm Phù Thủy, Già Làng, Thổi Sáo… để game kịch tính tối đa</li>
            </ul>
          </div>
        </section>

        {/* ===== QUẢN TRÒ ===== */}
        <section className="content-section" id="quan-tro">
          <div className="section-header">
            <span className="section-icon">📋</span>
            <h2 className="section-title">Thứ Tự Gọi Của Quản Trò</h2>
            <p className="section-subtitle">Đảm bảo game diễn ra mượt mà và không bị lộ thông tin</p>
          </div>
          <div className="order-list">
            {callingOrder.map((item, idx) => (
              <div key={idx} className="order-item">
                <span className="order-number">{idx + 1}</span>
                <div className="order-content"><h4>{item.name}</h4><p>{item.desc}</p></div>
              </div>
            ))}
          </div>
          <div className="tip-box">
            <div className="tip-title">📝 Cách ghi chú để không bị quên</div>
            <ul>
              <li>Liệt kê các vai trò được chọn trong game (trừ Dân làng vì Dân làng không được gọi dậy ban đêm)</li>
              <li>Khi gọi một chức năng, quản trò ghi ngay tên người mang chức năng đó bên cạnh. Ví dụ: Sói – A, B | Bảo vệ – C</li>
              <li>Khi chức năng được sử dụng, ghi chú lại để dễ theo dõi sự kiện xảy ra trong đêm</li>
              <li>Nếu một người chơi có chức năng đã chết, quản trò vẫn phải gọi tên chức năng đó để tránh làm lộ vai trò</li>
            </ul>
          </div>
        </section>
      </div>

      {/* FOOTER */}
      <Footer variant="full" />

      {/* Back to Top */}
      <button className={`back-to-top ${showBackToTop ? "visible" : ""}`} onClick={scrollToTop} aria-label="Back to top">↑</button>
    </>
  );
}
