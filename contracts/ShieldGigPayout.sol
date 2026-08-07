// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title ShieldGig Payout Contract
/// @notice Automatically releases insurance payouts to gig workers on Polygon Amoy testnet.
/// @dev Only the platform's trusted signer (owner) can trigger payouts.
///      Fund this contract with testnet MATIC before the demo.
contract ShieldGigPayout {
    address public owner;

    event ClaimPaid(address indexed worker, uint256 amount, uint256 timestamp);
    event Funded(address indexed sender, uint256 amount);

    constructor() {
        owner = msg.sender;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Not authorized");
        _;
    }

    /// @notice Pay a verified claim to a worker's wallet.
    /// @param worker The worker's wallet address.
    /// @param amount The payout amount in wei.
    function payClaim(address payable worker, uint256 amount) external onlyOwner {
        require(worker != address(0), "Invalid worker address");
        require(amount > 0, "Amount must be > 0");
        require(address(this).balance >= amount, "Insufficient contract balance");
        worker.transfer(amount);
        emit ClaimPaid(worker, amount, block.timestamp);
    }

    /// @notice Check the contract's current balance.
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }

    /// @notice Accept testnet MATIC to fund the contract.
    receive() external payable {
        emit Funded(msg.sender, msg.value);
    }
}
