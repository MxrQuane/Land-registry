'use strict';
const express = require('express');
const path = require('path');
const { spawn } = require('child_process');
const { connectOrg, submit, evaluate } = require('./fabric');
const { sha256, hederaClient, publish } = require('./link');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '../ui/dist')));

const HEDERA = path.join(__dirname, '../hedera');
const node = (...args) => ['node', args, __dirname];
const hh = (s) => ['npx', ['hardhat', 'run', `scripts/${s}.js`, '--network', 'testnet'], HEDERA];
// Only these commands can run
const scripts = {
    containers: () => ['docker', ['ps', '--format', '{{.Names}}  {{.Status}}'], __dirname],
    fabricDemo: () => node('demo.js'),
    check: (id) => node('check.js', id),
    tamper: (id) => node('check.js', id, '--tamper'),
    fabricRace: () => node('concurrent.js'),
    hederaTest: () => ['npx', ['hardhat', 'test'], HEDERA],
    hederaDemo: () => hh('demo'),
    hederaRace: () => hh('concurrent'),
};
const validId = (id) => /^\w[\w-]{0,39}$/.test(id || '');

app.post('/api/run', (req, res) => {
    const { name, id } = req.body;
    if (!Object.hasOwn(scripts, name)) return res.status(400).end('Unknown script');
    res.type('text/plain');
    if ((name === 'check' || name === 'tamper') && !validId(id)) return res.end('Enter a parcel ID first\n');
    const [cmd, args, cwd] = scripts[name](id);
    res.write(`$ ${cmd} ${args.join(' ')}\n`);
    const child = spawn(cmd, args, { cwd });
    child.stdout.on('data', (d) => res.write(d));
    child.stderr.on('data', (d) => res.write(d));
    child.on('error', (e) => res.write(`${e.message}\n`));
    child.on('close', (code) => res.end(`\n[finished, exit code ${code}]\n`));
});

const actions = { RegisterParcel: 1, UpdateDeed: 1, RequestSale: 1, ApproveSale: 2, Encumber: 2, Release: 2 };

app.post('/api/tx', async (req, res) => {
    const { fn, args } = req.body;
    if (!Object.hasOwn(actions, fn) || !validId(args?.[0])) return res.status(400).json({ error: 'Bad request' });
    let org, client;
    try {
        org = await connectOrg(actions[fn]);
        const { txId, record } = await submit(org.contract, fn, ...args.map(String));
        ({ client } = hederaClient());
        const seq = await publish(client, txId, record);
        res.json({ txId, seq, hash: sha256(record) });
    } catch (e) {
        res.status(400).json({ error: e.details?.[0]?.message ?? e.message });
    } finally {
        org?.close(); client?.close();
    }
});

app.get('/api/parcel/:id', async (req, res) => {
    let org;
    try {
        org = await connectOrg(1);
        res.json({
            parcel: await evaluate(org.contract, 'ReadParcel', req.params.id),
            history: await evaluate(org.contract, 'GetHistory', req.params.id),
        });
    } catch (e) {
        res.status(404).json({ error: e.details?.[0]?.message ?? e.message });
    } finally {
        org?.close();
    }
});

app.listen(3001, '127.0.0.1', () => console.log('Open http://localhost:3001'));
