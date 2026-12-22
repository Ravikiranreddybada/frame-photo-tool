# ADR 005-compression: Bounded quality search with resizing

Status: accepted.

Accept the first .92 JPEG if ≤1.9 MB. Otherwise binary-search down to .50. Resize by 20 percent if the floor is too large. Bound all loops and verify final JPEG MIME and <2,000,000 bytes.
