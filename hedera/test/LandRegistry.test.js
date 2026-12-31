const assert = require('assert');
const { ethers } = require('hardhat');

describe('LandRegistry', () => {
  let registry, admin, stranger;

  beforeEach(async () => {
    [admin, stranger] = await ethers.getSigners();
    registry = await (await ethers.getContractFactory('LandRegistry')).deploy();
    for (const role of ['REGISTRAR_ROLE', 'NOTARY_ROLE', 'BANK_ROLE']) {
      await registry.grantRole(ethers.id(role), admin.address);
    }
    await registry.registerParcel('P1', 'A', 100, 'd');
  });

  it('transfers after notary approval', async () => {
    await registry.requestSale('P1', 'B');
    await registry.approveSale('P1');
    const p = await registry.readParcel('P1');
    assert.equal(p.ownerId, 'B');
    assert.equal(p.status, 3n);
  });

  it('refuses to sell an encumbered parcel', async () => {
    await registry.encumber('P1', 'BankX');
    await assert.rejects(registry.requestSale('P1', 'B'), /Wrong parcel status/);
  });

  it('refuses a caller without the role', async () => {
    await assert.rejects(registry.connect(stranger).requestSale('P1', 'B'));
  });
});
