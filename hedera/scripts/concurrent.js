const { ethers } = require('hardhat');

// 5 separate senders, so nonce ordering can't distort the result
async function main() {
  const [me] = await ethers.getSigners();
  const registry = await ethers.getContractAt('LandRegistry', process.env.CONTRACT_ADDRESS);
  const id = `C${Date.now()}`;
  const opts = { gasLimit: 200000 };
  await (await registry.registerParcel(id, 'owner-A', 100, 'deed-v0', opts)).wait();

  console.log('Creating and funding 5 temporary accounts...');
  const senders = [];
  for (let i = 0; i < 5; i++) {
    const wallet = ethers.Wallet.createRandom().connect(ethers.provider);
    await (await me.sendTransaction({ to: wallet.address, value: ethers.parseEther('5'), gasLimit: 800000 })).wait();
    await (await registry.grantRole(ethers.id('REGISTRAR_ROLE'), wallet.address, opts)).wait();
    senders.push(registry.connect(wallet));
  }

  const race = async (label, send) => {
    const results = await Promise.allSettled(senders.map(async (c, i) => (await send(c, i)).wait()));
    results.forEach((r, i) => console.log(i + 1,
      r.status === 'fulfilled' ? `OK ${r.value.hash}` : `FAILED ${r.reason.shortMessage ?? r.reason.message}`));
    console.log(`${label}: ${results.filter((r) => r.status === 'fulfilled').length}/5 succeeded\n`);
  };

  await race('updateDeed', (c, i) => c.updateDeed(id, `deed-v${i + 1}`, opts));
  await race('requestSale (double sale)', (c, i) => c.requestSale(id, `buyer-${i + 1}`, opts));
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
