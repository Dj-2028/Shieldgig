import { BrowserProvider, Contract, parseEther, formatEther } from 'ethers';
import contractABI from '../../contracts/abi.json';

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS;
const RPC_URL = import.meta.env.VITE_RPC_URL;

// Polygon Amoy testnet chain config
export const AMOY_CHAIN = {
  chainId: '0x13882', // 80002 in hex
  chainName: 'Polygon Amoy Testnet',
  nativeCurrency: { name: 'MATIC', symbol: 'MATIC', decimals: 18 },
  rpcUrls: [RPC_URL || 'https://rpc-amoy.polygon.technology'],
  blockExplorerUrls: ['https://amoy.polygonscan.com'],
};

/**
 * Get a contract instance connected to the user's MetaMask signer.
 * @returns {Contract}
 */
export async function getContract() {
  if (!window.ethereum) {
    throw new Error('MetaMask is not installed');
  }
  if (!CONTRACT_ADDRESS) {
    throw new Error('VITE_CONTRACT_ADDRESS is not set in .env');
  }

  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  return new Contract(CONTRACT_ADDRESS, contractABI, signer);
}

/**
 * Execute a claim payout on-chain.
 * @param {string} workerAddress - The worker's wallet address
 * @param {number} amountInMatic - Payout amount in MATIC (e.g., 0.01)
 * @returns {{ txHash: string, explorerUrl: string }}
 */
export async function payClaim(workerAddress, amountInMatic) {
  const contract = await getContract();
  const amountWei = parseEther(amountInMatic.toString());

  const tx = await contract.payClaim(workerAddress, amountWei);
  const receipt = await tx.wait();

  const txHash = receipt.hash;
  return {
    txHash,
    explorerUrl: `https://amoy.polygonscan.com/tx/${txHash}`,
  };
}

/**
 * Get the contract's current balance.
 * @returns {string} Balance in MATIC
 */
export async function getContractBalance() {
  const contract = await getContract();
  const balance = await contract.getBalance();
  return formatEther(balance);
}

/**
 * Switch MetaMask to Polygon Amoy testnet.
 */
export async function switchToAmoy() {
  if (!window.ethereum) throw new Error('MetaMask not installed');

  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: AMOY_CHAIN.chainId }],
    });
  } catch (switchError) {
    // Chain not added — add it
    if (switchError.code === 4902) {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [AMOY_CHAIN],
      });
    } else {
      throw switchError;
    }
  }
}
