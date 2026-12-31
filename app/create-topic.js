'use strict';
const sdk = require('@hiero-ledger/sdk');
const { hederaClient } = require('./link');

(async () => {
    const { client, key } = hederaClient();
    try {
        const response = await new sdk.TopicCreateTransaction()
            .setSubmitKey(key.publicKey)   // only you can write to the topic
            .execute(client);
        const { topicId } = await response.getReceipt(client);
        console.log(`Put this in app/.env:\nHCS_TOPIC_ID=${topicId}`);
    } finally {
        client.close();
    }
})().catch((e) => { console.error(e.message); process.exit(1); });
