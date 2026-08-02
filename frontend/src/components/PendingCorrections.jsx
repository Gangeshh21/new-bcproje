import { useEffect, useState } from "react";
import { getContract } from "../contract/contract";


export default function PendingCorrections() {

    const [corrections, setCorrections] = useState([]);
    const [isOfficial, setIsOfficial] = useState(false);


    async function checkOfficial(){

        try{

            const { contract, signer } = await getContract();

            const address = await signer.getAddress();

            const status = await contract.officials(address);

            console.log(
                "Official:",
                address,
                status
            );

            setIsOfficial(status);

        }
        catch(err){

            console.log(err);

        }

    }



    async function loadCorrections() {

        try {

            const { contract } = await getContract();

            const count = Number(
                await contract.correctionCount()
            );

            let list = [];


            for(let i = 1; i <= count; i++) {


                const data = await contract.getCorrection(i);


                const correction = {

                    id: i,

                    landId: Number(data[0]),

                    area: data[1],

                    location: data[2],

                    documentHash: data[3],

                    approvals: Number(data[6]),

                    executed: data[7]

                };


                // only pending corrections

                if(!correction.executed){

                    list.push(correction);

                }

            }


            setCorrections(list);


        }
        catch(err){

            console.log(err);

        }

    }



    useEffect(()=>{

    loadCorrections();

    checkOfficial();


    if(window.ethereum){

        window.ethereum.on(
            "accountsChanged",
            async(accounts)=>{

                console.log(
                    "Account Changed:",
                    accounts[0]
                );


                setIsOfficial(false);


                await checkOfficial();

                await loadCorrections();

            }
        );

    }


    return()=>{

        if(window.ethereum){

            window.ethereum.removeAllListeners(
                "accountsChanged"
            );

        }

    };


},[]);




    async function approve(id){

        try{

            const {contract} = await getContract();


            const tx = await contract.approveCorrection(
                id
            );


            await tx.wait();


            alert(
                "Correction Approved"
            );


            loadCorrections();


        }
        catch(err){

            console.error(err);

            alert(err.message);

        }

    }




    return(

        <div style={{margin:"40px"}}>


            <h2>Pending Corrections</h2>



            {
                corrections.length === 0 ?


                <p>
                    No Pending Corrections
                </p>


                :


                corrections.map((c)=>(


                    <div
                    key={c.id}
                    style={{
                        border:"1px solid gray",
                        padding:"15px",
                        margin:"15px 0",
                        borderRadius:"10px"
                    }}
                    >


                    <p>
                    <b>Correction ID:</b> {c.id}
                    </p>


                    <p>
                    <b>Land ID:</b> {c.landId}
                    </p>


                    <p>
                    <b>New Area:</b> {c.area}
                    </p>


                    <p>
                    <b>New Location:</b> {c.location}
                    </p>


                    <p>
                    <b>New Document:</b> {c.documentHash}
                    </p>



                    <p>
                    <b>Approvals:</b> {c.approvals}/3
                    </p>



                    {
                        isOfficial && (

                            <button
                            onClick={() => approve(c.id)}
                            >
                                Approve
                            </button>

                        )
                    }



                    </div>


                ))

            }



        </div>

    );

}