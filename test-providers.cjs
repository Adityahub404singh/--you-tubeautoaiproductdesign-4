require("dotenv").config({ path: ".env.local" });

const https = require("https");

function test(name, url, headers = {}) {
    return new Promise((resolve) => {
        const req = https.get(url, { headers }, (res) => {
            console.log(`${name}: HTTP ${res.statusCode}`);
            res.resume();
            resolve();
        });

        req.setTimeout(15000, () => {
            console.log(`${name}: TIMEOUT`);
            req.destroy();
            resolve();
        });

        req.on("error", (err) => {
            console.log(`${name}: ERROR ${err.code || err.message}`);
            resolve();
        });
    });
}

async function main() {
    const pexels = process.env.PEXELS_API_KEY;
    const pixabay = process.env.PIXABAY_API_KEY;

    if (!pexels) console.log("PEXELS: KEY MISSING");
    else await test(
        "PEXELS",
        "https://api.pexels.com/videos/search?query=cinematic%20city&per_page=1",
        { Authorization: pexels }
    );

    if (!pixabay) console.log("PIXABAY: KEY MISSING");
    else {
        const url = new URL("https://pixabay.com/api/videos/");
        url.searchParams.set("key", pixabay);
        url.searchParams.set("q", "cinematic");
        url.searchParams.set("per_page", "3");

        await test("PIXABAY", url);
    }
}

main();
