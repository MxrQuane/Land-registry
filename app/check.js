'use strict';
// Usage: node check.js <parcelId> [--tamper]
const { connectOrg, evaluate } = require('./fabric');
const { sha256 } = require('./link');

async function readTopic() {
    const base = 'https://testnet.mirrornode.hedera.com';
    let next = `/api/v1/topics/${process.env.HCS_TOPIC_ID}/messages?limit=100`;
    const anchors = new Map();
    while (next) {
        const res = await fetch(base + next);
        if (!res.ok) throw new Error(`Mirror node error ${res.status}`);
        const body = await res.json();
        for (const m of body.messages) {
            const msg = JSON.parse(Buffer.from(m.message, 'base64').toString());
            anchors.set(msg.fabricTxId, { hash: msg.sha256, seq: m.sequence_number });
        }
        next = body.links?.next;
    }
    return anchors;
}

(async () => {
    const [id, flag] = process.argv.slice(2);
    if (!id) throw new Error('Usage: node check.js <parcelId> [--tamper]');
    const org = await connectOrg(1);
    try {
        const history = await evaluate(org.contract, 'GetHistory', id);
        const anchors = await readTopic();
        for (const { txId, record } of history) {
            const data = flag === '--tamper' ? { ...record, ownerId: 'thief' } : record;
            const anchor = anchors.get(txId);
            const result = !anchor ? 'NOT ANCHORED' : anchor.hash === sha256(data) ? 'MATCH' : 'MISMATCH';
            console.log(`${result.padEnd(12)} msg #${anchor?.seq ?? '-'}  tx ${txId.slice(0, 16)}...`);
        }
    } finally {
        org.close();
    }
})().catch((e) => { console.error(e.message); process.exit(1); });
