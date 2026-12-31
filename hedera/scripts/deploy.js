const { ethers } = require('hardhat');

async function main() {
  const [me] = await ethers.getSigners();
  const registry = await (await ethers.getContractFactory('LandRegistry')).deploy();
  await registry.waitForDeployment();

  // Demo shortcut: one account holds all three roles
  for (const role of ['REGISTRAR_ROLE', 'NOTARY_ROLE', 'BANK_ROLE']) {
    await (await registry.grantRole(ethers.id(role), me.address)).wait();
  }
  console.log(`Put this in hedera/.env:\nCONTRACT_ADDRESS=${await registry.getAddress()}`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
