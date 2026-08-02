import { useState } from "react";
import { getContract } from "../contract/contract";

export default function ApproveCorrection() {

    const [id, setId] = useState("");

    async function approve() {

        if (!id) {
            alert("Enter Correction ID");
            return;
        }

        try {

            const { contract } = await getContract();

            const tx = await contract.approveCorrection(Number(id));

            await tx.wait();

            alert("Correction Approved");

            setId("");

        } catch (err) {

            console.error(err);

            alert(err.reason || err.message);

        }

    }

    return (

        <div style={{margin:"40px"}}>

            <h2>Approve Correction</h2>

            <input
                type="number"
                placeholder="Correction ID"
                value={id}
                onChange={(e)=>setId(e.target.value)}
            />

            <br/><br/>

            <button onClick={approve}>
                Approve
            </button>

        </div>

    );

}