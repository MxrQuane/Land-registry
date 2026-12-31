const { ethers } = require('hardhat');

async function main() {
  const registry = await ethers.getContractAt('LandRegistry', process.env.CONTRACT_ADDRESS);
  const id = `P${Date.now()}`;
  const run = async (name, ...args) => {
    const receipt = await (await registry[name](...args, { gasLimit: 500000 })).wait();
    console.log(`${name} OK  https://hashscan.io/testnet/transaction/${receipt.hash}`);
  };

  await run('registerParcel', id, 'owner-A', 250, 'deed-v1');
  await run('updateDeed', id, 'deed-v2');
  await run('encumber', id, 'BankX');
  try {
    await run('requestSale', id, 'owner-B');
  } catch {
    console.log('Sale of a mortgaged parcel refused (reverted)');
  }
  await run('release', id);
  await run('requestSale', id, 'owner-B');
  await run('approveSale', id);

  console.log('Read:', (await registry.readParcel(id)).toObject());

  // History = the events this contract emitted for this parcel
  const from = Math.max(0, (await ethers.provider.getBlockNumber()) - 1000);
  const events = await registry.queryFilter('ParcelChanged', from);
  for (const e of events.filter((e) => e.args.parcelId === id)) {
    console.log('History:', Number(e.args.status), e.args.ownerId, e.transactionHash);
  }
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
