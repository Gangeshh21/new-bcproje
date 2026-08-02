import { useEffect, useState } from "react";
import { getContract } from "../contract/contract";

export default function Dashboard(){

    const [landCount,setLandCount]=useState(0);

    const [correctionCount,setCorrectionCount]=useState(0);

    useEffect(()=>{

        load();

    },[]);


    async function load(){

        const {contract}=await getContract();

        const lands=Number(
            await contract.landCount()
        );

        const corrections=Number(
            await contract.correctionCount()
        );

        setLandCount(lands);

        setCorrectionCount(corrections);

    }


    return(

        <div
        style={{
            display:"flex",
            justifyContent:"center",
            gap:"20px",
            marginTop:"30px",
            marginBottom:"30px"
        }}
        >

            <div
            style={{
                background:"#2563eb",
                color:"white",
                padding:"20px",
                borderRadius:"12px",
                width:"220px",
                textAlign:"center"
            }}
            >

                <h2>{landCount}</h2>

                <p>Total Lands</p>

            </div>


            <div
            style={{
                background:"#ca8a04",
                color:"white",
                padding:"20px",
                borderRadius:"12px",
                width:"220px",
                textAlign:"center"
            }}
            >

                <h2>{correctionCount}</h2>

                <p>Total Corrections</p>

            </div>

        </div>

    );

}