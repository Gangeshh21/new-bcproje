import { sha256 } from "js-sha256";

export async function generateHash(record){

    const hash =
        "0x" +
        sha256(record.document);

    const checkValue =
        Date.now().toString();

    return {

        hash,
        checkValue

    };

}