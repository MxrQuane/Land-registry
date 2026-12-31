'use strict';
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const grpc = require('@grpc/grpc-js');
const { connect, signers } = require('@hyperledger/fabric-gateway');

const NETWORK = process.env.TEST_NETWORK_PATH;
if (!NETWORK) throw new Error('Set TEST_NETWORK_PATH in app/.env');

const firstFile = (dir) => path.join(dir, fs.readdirSync(dir)[0]);

async function connectOrg(n) {
    const domain = `org${n}.example.com`;
    const base = path.join(NETWORK, 'organizations/peerOrganizations', domain);
    const msp = path.join(base, `users/User1@${domain}/msp`);
    const tls = fs.readFileSync(path.join(base, `peers/peer0.${domain}/tls/ca.crt`));
    const client = new grpc.Client(
        `localhost:${n === 1 ? 7051 : 9051}`,
        grpc.credentials.createSsl(tls),
        { 'grpc.ssl_target_name_override': `peer0.${domain}` },
    );
    const gateway = connect({
        client,
        identity: { mspId: `Org${n}MSP`, credentials: fs.readFileSync(firstFile(path.join(msp, 'signcerts'))) },
        signer: signers.newPrivateKeySigner(
            crypto.createPrivateKey(fs.readFileSync(firstFile(path.join(msp, 'keystore'))))),
    });
    const contract = gateway.getNetwork('mychannel').getContract('land');
    return { contract, close: () => { gateway.close(); client.close(); } };
}

const decode = (bytes) => new TextDecoder().decode(bytes);

async function submit(contract, fn, ...args) {
    const tx = await contract.submitAsync(fn, { arguments: args });
    const status = await tx.getStatus();
    if (!status.successful) {
        throw new Error(`Tx ${status.transactionId} invalid, code ${status.code} (11 = MVCC_READ_CONFLICT)`);
    }
    return { txId: status.transactionId, record: JSON.parse(decode(tx.getResult())) };
}

const evaluate = async (contract, fn, ...args) =>
    JSON.parse(decode(await contract.evaluateTransaction(fn, ...args)));

module.exports = { connectOrg, submit, evaluate };
