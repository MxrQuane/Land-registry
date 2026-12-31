# Land registry (Team C1): Fabric + Hedera

Names and roles (R1–R4): _fill in_

Needs: Docker, Node.js 18+, fabric-samples (Fabric 3.1), a Hedera testnet ECDSA account.
On Windows, run everything inside WSL2.

## 1. Fabric
    cd fabric-samples/test-network
    ./network.sh up createChannel
    ./network.sh deployCC -ccn land -ccp /full/path/to/chaincode/land-registry -ccl javascript

## 2. Link + client
    cd app && npm install
    cp .env.example .env          # fill it in
    node create-topic.js          # once, then add HCS_TOPIC_ID to .env
    node demo.js                  # prints the parcel ID
    node check.js <parcelId>      # expect MATCH
    node check.js <parcelId> --tamper   # expect MISMATCH
    node concurrent.js            # Fabric observation

## 3. Hedera contract
    cd hedera && npm install
    npx hardhat test
    cp .env.example .env          # add your private key
    npx hardhat run scripts/deploy.js --network testnet   # add CONTRACT_ADDRESS to .env
    npx hardhat run scripts/demo.js --network testnet
    npx hardhat run scripts/concurrent.js --network testnet   # needs about 30 test HBAR

## Simplifications to mention in the report
- Org2 stands for both notaries and banks, so Fabric does not tell them apart.
- On Hedera one account holds all three roles in the demo.
- TRANSFERRED is final, following the lifecycle in the guide.
