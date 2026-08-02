import { useState } from "react";
import { getContract } from "../contract/contract";

export default function RequestCorrection() {

    const [data, setData] = useState({
        landId: "",
        area: "",
        location: "",
        document: ""
    });

    function handle(e) {
        setData({
            ...data,
            [e.target.name]: e.target.value
        });
    }

    async function submit() {

    try {

        const { contract } = await getContract();

        // Existing land record lao
        const land = await contract.getLand(
            Number(data.landId)
        );

        // Purana hash use karo
        const hash = land.chameleonHash;

        // Bas check value change karo
        const checkValue = Date.now().toString();

        const tx = await contract.requestCorrection(

            Number(data.landId),

            data.area,

            data.location,

            data.document,

            hash,

            checkValue

        );

        await tx.wait();

        alert("Correction Request Submitted");

    }
    catch (err) {

        console.error(err);

        alert(err.reason || err.message);

    }

}

    return (

        <div style={{margin:"40px"}}>

            <h2>Request Correction</h2>

            <input placeholder="Land ID" name="landId" onChange={handle}/>
            <br/><br/>

            <input placeholder="New Area" name="area" onChange={handle}/>
            <br/><br/>

            <input placeholder="New Location" name="location" onChange={handle}/>
            <br/><br/>

            <input placeholder="New Document Hash" name="document" onChange={handle}/>
            <br/><br/>

            <button onClick={submit}>
                Submit Correction
            </button>

        </div>

    );

}