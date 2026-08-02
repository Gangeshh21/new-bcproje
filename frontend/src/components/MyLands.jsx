import { useEffect, useState } from "react";
import { getContract } from "../contract/contract";

export default function MyLands() {

    const [lands, setLands] = useState([]);

    async function loadLands() {

        try {

            const { contract, signer } = await getContract();

            const address = await signer.getAddress();

            console.log("Current Wallet:", address);

            const count = Number(await contract.landCount());

            console.log("Land Count:", count);

            let records = [];

            for (let i = 1; i <= count; i++) {

                const land = await contract.getLand(i);

                console.log("Land", i, land);

                if (
                    land.owner &&
                    land.owner.toLowerCase() === address.toLowerCase()
                ) {
                    records.push(land);
                }

            }

            console.log("Records:", records);

            setLands(records);

        } catch (err) {
            console.error(err);
        }
    }

   useEffect(() => {

    loadLands();


    if(window.ethereum){

        window.ethereum.on(
            "accountsChanged",
            (accounts)=>{

                console.log("Changed account:", accounts[0]);

                setLands([]); // purane records clear

                loadLands();

            }
        );


        window.ethereum.on(
            "chainChanged",
            ()=>{
                window.location.reload();
            }
        );

    }


    return () => {

        if(window.ethereum){

            window.ethereum.removeAllListeners(
                "accountsChanged"
            );

            window.ethereum.removeAllListeners(
                "chainChanged"
            );

        }

    };


}, []);

    return (

        <div style={{ margin: "40px" }}>

            <h2>My Land Records</h2>

            {
                lands.length === 0 ?

                    <p>No records found</p>

                    :

                    lands.map((land) => (

                        <div
                            key={Number(land.id)}
                            style={{
                                border: "1px solid gray",
                                padding: "15px",
                                marginBottom: "15px",
                                borderRadius: "10px"
                            }}
                        >

                            <p><b>ID:</b> {Number(land.id)}</p>
                            <p><b>Owner:</b> {land.owner}</p>
                            <p><b>Survey Number:</b> {land.surveyNumber}</p>
                            <p><b>Area:</b> {land.area}</p>
                            <p><b>Location:</b> {land.location}</p>
                            <p><b>Document Hash:</b> {land.documentHash}</p>
                            <p><b>Chameleon Hash:</b> {land.chameleonHash}</p>
                            <p><b>Check Value:</b> {land.checkValue}</p>
                             <p>
<b>Status:</b>{" "}
{
    Number(land.status) === 0
        ? "Active"
        : Number(land.status) === 1
        ? "Correction Pending"
        : "Corrected"
}
</p>

                        </div>

                    ))

            }

        </div>

    );

}