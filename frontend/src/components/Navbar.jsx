import Wallet from "./Wallet";

export default function Navbar({ wallet }) {
    return (
        <nav
            style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "15px 30px",
                background: "#1e293b",
                color: "white",
            }}
        >
            <h2>Land Registry DApp</h2>

            <Wallet {...wallet} />
        </nav>
    );
}