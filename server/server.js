const express = require("express");
const cors = require("cors");

const { generateChameleonHash } =
    require("../crypto/chameleonHash");

const app = express();

app.use(cors());

app.use(express.json());

app.post("/generateHash", async (req, res) => {

    try {

        const result =
            await generateChameleonHash(req.body);

        res.json(result);

    } catch (err) {

        console.log(err);

        res.status(500).json({
            error: err.message
        });

    }

});

app.listen(5001, () => {

    console.log(
        "Server Running on Port 5001"
    );

});