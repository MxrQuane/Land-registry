const { ethers } = require('hardhat');
(async () => {
  const c = await ethers.getContractAt('LandRegistry', process.env.CONTRACT_ADDRESS);
  console.time('hedera');
  await (await c.registerParcel('T' + Date.now(), 'A', 100, 'd', { gasLimit: 200000 })).wait();
  console.timeEnd('hedera');
})();
