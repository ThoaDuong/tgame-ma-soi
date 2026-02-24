interface FooterProps {
    variant: "landing" | "full";
}

export default function Footer({ variant }: FooterProps) {
    if (variant === "landing") {
        return (
            <footer className="landing-footer">
                <p>TGame: Ma Sói — Chơi board game online cùng bạn bè</p>
                <a href="/rule">📖 Xem Luật Chơi</a>
            </footer>
        );
    }

    // variant === "full"
    return (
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
    );
}
