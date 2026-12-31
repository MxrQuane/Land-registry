'use strict';
const { connectOrg, submit } = require('./fabric');
const { hederaClient, publish } = require('./link');

(async () => {
    const registry = await connectOrg(1);
    const { client } = hederaClient();
    const id = `C${Date.now()}`;
    try {
        const first = await submit(registry.contract, 'RegisterParcel', id, 'owner-A', '100', 'deed-v0');
        await publish(client, first.txId, first.record);

        const results = await Promise.allSettled(
            [1, 2, 3, 4, 5].map((i) => submit(registry.contract, 'UpdateDeed', id, `deed-v${i}`)));

        for (const [i, r] of results.entries()) {
            console.log(i + 1, r.status === 'fulfilled' ? `OK ${r.value.txId}` : `FAILED ${r.reason.message}`);
            if (r.status === 'fulfilled') await publish(client, r.value.txId, r.value.record);
        }
        console.log(`\nFabric: ${results.filter((r) => r.status === 'fulfilled').length}/5 succeeded`);
    } finally {
        registry.close(); client.close();
    }
})().catch((e) => { console.error(e.details ?? e.message); process.exit(1); });
