'use strict';
require('dotenv').config({ quiet: true });
const crypto = require('crypto');
const sdk = require('@hiero-ledger/sdk');

// Sorted keys, so the same record always gives the same hash
const canonical = (o) => JSON.stringify(o, Object.keys(o).sort());
const sha256 = (record) => crypto.createHash('sha256').update(canonical(record)).digest('hex');

function hederaClient() {
    const { HEDERA_ACCOUNT_ID, HEDERA_PRIVATE_KEY } = process.env;
    const key = sdk.PrivateKey.fromStringECDSA(HEDERA_PRIVATE_KEY);
    return { key, client: sdk.Client.forTestnet().setOperator(HEDERA_ACCOUNT_ID, key) };
}

async function publish(client, fabricTxId, record) {
    const response = await new sdk.TopicMessageSubmitTransaction()
        .setTopicId(process.env.HCS_TOPIC_ID)
        .setMessage(JSON.stringify({ fabricTxId, sha256: sha256(record) }))
        .execute(client);
    const receipt = await response.getReceipt(client);
    return receipt.topicSequenceNumber.toString();
}

module.exports = { sha256, hederaClient, publish };
