'use strict';
const { connectOrg, submit, evaluate } = require('./fabric');
const { hederaClient, publish } = require('./link');

(async () => {
    const registry = await connectOrg(1);
    const notary = await connectOrg(2);
    const { client } = hederaClient();
    const id = `P${Date.now()}`;

    const run = async (org, fn, ...args) => {
        const { txId, record } = await submit(org.contract, fn, ...args);
        const seq = await publish(client, txId, record);
        console.log(`\n${fn} OK\n  tx ${txId}\n  HCS message #${seq}\n `, record);
    };

    try {
        await run(registry, 'RegisterParcel', id, 'owner-A', '250', 'deed-v1');
        await run(registry, 'UpdateDeed', id, 'deed-v2');
        await run(notary, 'Encumber', id, 'BankX');

        try {
            await submit(registry.contract, 'RequestSale', id, 'owner-B');
        } catch (e) {
            console.log('\nSale of a mortgaged parcel refused:', e.details?.[0]?.message ?? e.message);
        }

        await run(notary, 'Release', id);
        await run(registry, 'RequestSale', id, 'owner-B');
        await run(notary, 'ApproveSale', id);

        console.log('\nRead:', await evaluate(registry.contract, 'ReadParcel', id));
        console.log('History:', await evaluate(registry.contract, 'GetHistory', id));
        console.log(`\nVerify with: node check.js ${id}`);
    } finally {
        registry.close(); notary.close(); client.close();
    }
})().catch((e) => { console.error(e.details ?? e.message); process.exit(1); });
