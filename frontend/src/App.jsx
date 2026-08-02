import Navbar from "./components/Navbar";
import Dashboard from "./components/Dashboard";
import RegisterLand from "./components/RegisterLand";
import MyLands from "./components/MyLands";
import RequestCorrection from "./components/RequestCorrection";
import PendingCorrections from "./components/PendingCorrections";

export default function App() {

    return (

        <div>

            <Navbar />

            <h1
                style={{
                    textAlign: "center",
                    marginTop: "50px",
                }}
            >
                Redactable Blockchain-Based Land Registry
            </h1>

            <Dashboard />

            <RegisterLand />

            <MyLands />

            <RequestCorrection />

            <PendingCorrections />

        </div>

    );

}