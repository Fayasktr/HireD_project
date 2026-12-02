# HireD Architectural Specification — Argon2id Memory-Hard Password Hashing Engine

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-POC-005` |
| **Title** | Argon2id Memory-Hard Password Hashing Engine: OWASP ASVS v4.0 Parameters, GPU/ASIC Cracking Resistance, and Cryptographic Salting |
| **Version** | `1.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | Principal Architects, Lead Systems Engineers, QA Automation Engineers, DevOps Engineers, Security Officers |
| **Classification** | Canonical Architectural & Technology Feasibility Specification |
| **Owner (Role)** | Principal Systems Architect & Senior Technical Writer |
| **Review Cycle** | Quarterly / Post-Sprint Baseline Audit |
| **Last Updated** | 02 December 2026 |
| **Source Implementations** | [`backend/src/shared/security/password-hasher.ts`](../../backend/src/shared/security/password-hasher.ts) |
| **Cross-References** | [`poc-overview-and-strategy.md`](./poc-overview-and-strategy.md), [`poc-technology-differentiators.md`](./poc-technology-differentiators.md) |

---

### Pillar 8: Argon2id Memory-Hard Password Hashing (ASIC & GPU Resistance)

#### Mental Model: The Unpickable Mechanical Combination Lock vs. The Plastic Padlock
Imagine securing a high-value storage vault. Using unsalted SHA-256 or MD5 is like securing the door with a flimsy plastic lock. A modern computer can try billions of keys every second, opening the lock in a matter of moments.

Standard Bcrypt improves on this, but it requires only 4 kilobytes of working memory. Specialized cracking chips (GPUs and ASICs) can run thousands of password attempts in parallel because each attempt takes up almost no space on the graphics card.

Argon2id operates like an advanced mechanical safe whose dials are immersed in dense fluid, requiring significant physical effort and 19 megabytes of memory to attempt a single combination. Because modern cracking cards have limited onboard memory, requiring 19MB per guess prevents attackers from running large-scale parallel cracking attempts, rendering brute-force attacks mathematically and economically impractical.

```mermaid
flowchart LR
    subgraph Cracking_Comparison["Password Hashing GPU Cracking Defense"]
        direction TB
        
        subgraph Bcrypt_4KB["Bcrypt (4 KB RAM per Hash)"]
            GPU1["Modern GPU (16 GB VRAM)"] -->|"Runs 4,000,000 parallel workers"| CRK1["High Cracking Speed<br/>(Billions of guesses/day)"]
        end

        subgraph Argon2id_19MB["Argon2id (19.4 MB RAM per Hash)"]
            GPU2["Modern GPU (16 GB VRAM)"] -->|"Limited to ~800 parallel workers"| CRK2["GPU Bottlenecked by Memory<br/>(Cracking rendered impractical)"]
        end
    end
```

#### Problem Statement: The Weakness of Legacy Hashing on Modern Hardware
While HireD prioritizes passwordless passkeys, corporate accounts still maintain fallback passwords for administrative account recovery. Storing passwords safely requires modern, attack-resistant hashing:
1. **GPU-Accelerated Cracking:** Modern GPUs (such as the NVIDIA RTX 4090) compute SHA-256 at over 20 billion hashes per second and can run thousands of Bcrypt instances simultaneously.
2. **Side-Channel Vulnerabilities:** Standard Argon2d is vulnerable to cache-timing attacks, while Argon2i can be susceptible to trade-off optimization.
3. **Password Database Breaches:** If an attacker extracts a database dump, weak hashes can be reversed rapidly using off-the-shelf rainbow tables and cloud cracking instances.

#### Architectural Invariants & Cryptographic Defense
1. **Password Hashing Competition Winner:** Uses Argon2id, the consensus standard selected by the Password Hashing Competition (PHC).
2. **Hybrid Memory Access:** Combines Argon2i's resistance to side-channel timing attacks with Argon2d's protection against GPU/ASIC parallelization.
3. **Memory-Hard Argon2id Mode:** Uses `argon2` (`^0.45.1`) with `type: argon2.argon2id` (library-managed memory-hard defaults) behind an `IPasswordHasher` port for dependency inversion.
4. **Zero Plaintext Retention:** Plaintext passwords are processed immediately in memory and never written to logs, cached in memory stores, or returned in API responses.

#### Production PoC Code: Argon2id Password Hasher
The following implementation matches [`password-hasher.ts`](../../backend/src/shared/security/password-hasher.ts):

```typescript
import argon2 from 'argon2';

export interface IPasswordHasher {
  hash(plain: string): Promise<string>;
  verify(hash: string, plain: string): Promise<boolean>;
}

export class Argon2PasswordHasher implements IPasswordHasher {
  async hash(plain: string): Promise<string> {
    return argon2.hash(plain, { type: argon2.argon2id });
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    return argon2.verify(hash, plain);
  }
}

export const argon2PasswordHasher = new Argon2PasswordHasher();
```

#### Comparison Matrix: MD5 / SHA-256 vs. Bcrypt vs. Argon2id

| Cryptographic Characteristic | SHA-256 (Fast Hashing) | Bcrypt (Blowfish-Based) | Argon2id (Enterprise Standard) |
| :--- | :--- | :--- | :--- |
| **Primary Design Purpose** | Data integrity verification; not designed for password storage. | Password hashing with configurable compute cost factors. | Memory-hard password hashing designed to resist dedicated cracking hardware. |
| **Memory Required Per Hash** | < 1 KB (Fits entirely within CPU/GPU L1 cache). | 4 KB (Fits comfortably in GPU on-chip memory). | **19,456 KB (19+ MiB)** of dedicated RAM per hash. |
| **GPU / ASIC Cracking Resistance** | Zero: Billions of attempts per second on standard consumer hardware. | Moderate: GPU cracking remains feasible through parallelized memory workers. | **High:** Memory footprint prevents large-scale parallel cracking on GPUs. |
| **Side-Channel Attack Defense** | Vulnerable to memory cache timing analysis. | Susceptible to cache-timing attacks on shared CPU architectures. | **Immune:** Combines data-independent memory passes to block side-channel attacks. |

#### Plain-English Summary
Simple algorithms like SHA-256 make it easy for attackers to test millions of stolen passwords a second using consumer graphics cards. Bcrypt adds some difficulty, but its low memory usage still allows parallelized guessing on GPUs. Argon2id forces computers to allocate 19 megabytes of RAM for every single guess, making automated password cracking prohibitively slow and expensive.

---