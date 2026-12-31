// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract LandRegistry is AccessControl {
    bytes32 public constant REGISTRAR_ROLE = keccak256("REGISTRAR_ROLE");
    bytes32 public constant NOTARY_ROLE = keccak256("NOTARY_ROLE");
    bytes32 public constant BANK_ROLE = keccak256("BANK_ROLE");

    enum Status { NONE, REGISTERED, SALE_PENDING, TRANSFERRED, ENCUMBERED }

    struct Parcel {
        string ownerId;
        uint256 areaM2;
        string deedHash;
        string mortgageBank;
        string pendingBuyer;
        Status status;
    }

    mapping(string => Parcel) private parcels;

    event ParcelChanged(string parcelId, Status status, string ownerId);

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    modifier inStatus(string memory id, Status expected) {
        require(parcels[id].status == expected, "Wrong parcel status");
        _;
    }

    function _emit(string memory id) private {
        emit ParcelChanged(id, parcels[id].status, parcels[id].ownerId);
    }

    function registerParcel(string calldata id, string calldata ownerId, uint256 areaM2, string calldata deedHash)
        external onlyRole(REGISTRAR_ROLE) inStatus(id, Status.NONE)
    {
        require(areaM2 > 0, "Area must be positive");
        parcels[id] = Parcel(ownerId, areaM2, deedHash, "", "", Status.REGISTERED);
        _emit(id);
    }

    function readParcel(string calldata id) external view returns (Parcel memory) {
        require(parcels[id].status != Status.NONE, "Parcel does not exist");
        return parcels[id];
    }

    function updateDeed(string calldata id, string calldata deedHash) external onlyRole(REGISTRAR_ROLE) {
        require(parcels[id].status != Status.NONE, "Parcel does not exist");
        parcels[id].deedHash = deedHash;
        _emit(id);
    }

    function requestSale(string calldata id, string calldata buyerId)
        external onlyRole(REGISTRAR_ROLE) inStatus(id, Status.REGISTERED)
    {
        parcels[id].pendingBuyer = buyerId;
        parcels[id].status = Status.SALE_PENDING;
        _emit(id);
    }

    function approveSale(string calldata id)
        external onlyRole(NOTARY_ROLE) inStatus(id, Status.SALE_PENDING)
    {
        parcels[id].ownerId = parcels[id].pendingBuyer;
        parcels[id].pendingBuyer = "";
        parcels[id].status = Status.TRANSFERRED;
        _emit(id);
    }

    function encumber(string calldata id, string calldata bank)
        external onlyRole(BANK_ROLE) inStatus(id, Status.REGISTERED)
    {
        parcels[id].mortgageBank = bank;
        parcels[id].status = Status.ENCUMBERED;
        _emit(id);
    }

    function release(string calldata id)
        external onlyRole(BANK_ROLE) inStatus(id, Status.ENCUMBERED)
    {
        parcels[id].mortgageBank = "";
        parcels[id].status = Status.REGISTERED;
        _emit(id);
    }
}
