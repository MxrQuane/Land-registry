require('dotenv').config({ quiet: true });
require('@nomicfoundation/hardhat-ethers');

const key = process.env.HEDERA_PRIVATE_KEY;

module.exports = {
  solidity: '0.8.24',
  networks: {
    testnet: { url: 'https://testnet.hashio.io/api', chainId: 296, accounts: key ? [key] : [] },
  },
};
