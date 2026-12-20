// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// Product tracking (Created -> Shipped -> Delivered) where only the buyer can confirm delivery, using a ZK proof

interface IVerifier {
    // the generated Groth16 verifier, returns true if the proof is valid
    function verifyProof(
        uint[2] calldata a,
        uint[2][2] calldata b,
        uint[2] calldata c,
        uint[3] calldata pubSignals
    ) external view returns (bool);
}

contract ProductTracking {
    enum Status { Created, Shipped, Delivered }

    struct Product {
        uint256 id;
        string name;
        address buyer;
        uint256 commitment;
        Status status;
        uint256 lastUpdated;
    }

    uint256 private constant SNARK_SCALAR_FIELD =
        21888242871839275222246405745257275088548364400416034343698204186575808495617;

    address public authorizedAccount;
    IVerifier public immutable verifier;
    uint256 public productCount;
    mapping(uint256 => Product) public products;

    event ProductCreated(uint256 indexed id, string name, address indexed buyer, address indexed by);

    event StatusChanged(
        uint256 indexed id,
        Status from,
        Status to,
        address indexed by,
        uint256 timestamp
    );

    // only the seller can pass
    modifier onlyAuthorized() {
        require(msg.sender == authorizedAccount, "Not authorized");
        _;
    }

    // ids start at 1, anything else was never created
    modifier productExists(uint256 id) {
        require(id > 0 && id <= productCount, "Product does not exist");
        _;
    }

    // the deployer becomes the seller, and the verifier address is fixed here forever
    constructor(address verifierAddress) {
        require(verifierAddress != address(0), "Verifier cannot be zero address");
        authorizedAccount = msg.sender;
        verifier = IVerifier(verifierAddress);
    }

    // seller adds a product for a buyer, only the hash of the secret (commitment) is stored
    function createProduct(string calldata name, address buyer, uint256 commitment)
        external
        onlyAuthorized
        returns (uint256)
    {
        require(bytes(name).length > 0, "Name cannot be empty");
        require(buyer != address(0), "Buyer cannot be zero address");
        require(buyer != authorizedAccount, "Buyer cannot be the seller");
        require(commitment != 0 && commitment < SNARK_SCALAR_FIELD, "Invalid commitment");

        productCount++;
        products[productCount] = Product(productCount, name, buyer, commitment, Status.Created, block.timestamp);

        emit ProductCreated(productCount, name, buyer, msg.sender);
        return productCount;
    }

    // seller ships the product (Created -> Shipped)
    function shipProduct(uint256 id) external onlyAuthorized productExists(id) {
        _advance(products[id], Status.Shipped);
    }

    // buyer confirms delivery with a proof, the public inputs come from storage and msg.sender, not from the caller
    function confirmDelivery(
        uint256 id,
        uint[2] calldata a,
        uint[2][2] calldata b,
        uint[2] calldata c
    ) external productExists(id) {
        Product storage product = products[id];
        require(msg.sender == product.buyer, "Not the buyer");

        require(product.status != Status.Delivered, "Product already delivered");
        require(product.status == Status.Shipped, "Invalid state transition");

        uint[3] memory pubSignals = [product.commitment, id, uint256(uint160(msg.sender))];
        require(verifier.verifyProof(a, b, c, pubSignals), "Invalid proof");

        _advance(product, Status.Delivered);
    }

    // every status change goes through here: only one step forward, so no going back, skipping or repeating
    function _advance(Product storage product, Status newStatus) internal {
        Status current = product.status;

        require(current != Status.Delivered, "Product already delivered");
        require(uint8(newStatus) == uint8(current) + 1, "Invalid state transition");

        product.status = newStatus;
        product.lastUpdated = block.timestamp;

        emit StatusChanged(product.id, current, newStatus, msg.sender, block.timestamp);
    }
}
