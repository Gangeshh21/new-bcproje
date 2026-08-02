import { useState } from "react";
import { getContract } from "../contract/contract";
import { generateHash } from "../utils/hash";
import { sha256 } from "js-sha256";

export default function RegisterLand() {

    const [form, setForm] = useState({
        survey: "",
        area: "",
        location: "",
        document: ""
    });

    function handleChange(e) {

        setForm({
            ...form,
            [e.target.name]: e.target.value
        });

    }

    async function handleFile(e) {

        const file = e.target.files[0];

        if (!file) return;

        const buffer = await file.arrayBuffer();

        const documentHash = sha256(buffer);

        setForm(prev => ({
            ...prev,
            document: documentHash
        }));

        alert("Document Hash Generated");

        console.log("Document Hash:", documentHash);

    }

    async function registerLand() {

        try {

            console.log("FORM:", form);

            const { hash, checkValue } =
                await generateHash(form);

            console.log("Generated Hash:", hash);
            console.log("Check Value:", checkValue);

            const { contract } =
                await getContract();

            const tx =
                await contract.registerLand(
                    form.survey,
                    form.area,
                    form.location,
                    form.document,
                    hash,
                    checkValue
                );

            console.log("Transaction Sent");

            await tx.wait();

            console.log("Transaction Confirmed");

            alert("Land Registered Successfully");

            setForm({
                survey: "",
                area: "",
                location: "",
                document: ""
            });

        }
        catch(err){

            console.error(err);

            alert(err.reason || err.message);

        }

    }

    return (

        <div
            style={{
                width: "500px",
                margin: "40px auto"
            }}
        >

            <h2>Register Land</h2>

            <input
                placeholder="Survey Number"
                name="survey"
                value={form.survey}
                onChange={handleChange}
            />

            <br /><br />

            <input
                placeholder="Area"
                name="area"
                value={form.area}
                onChange={handleChange}
            />

            <br /><br />

            <input
                placeholder="Location"
                name="location"
                value={form.location}
                onChange={handleChange}
            />

            <br /><br />

            <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={handleFile}
            />

            <br /><br />

            <p><b>Document Hash</b></p>

            <textarea
                readOnly
                value={form.document}
                rows={4}
                style={{
                    width: "100%"
                }}
            />

            <br /><br />

            <button onClick={registerLand}>
                Register Land
            </button>

        </div>

    );

}