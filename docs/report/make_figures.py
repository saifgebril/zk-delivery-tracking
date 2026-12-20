"""Draws the two report figures: the state machine and the end-to-end flow."""
from pathlib import Path

import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

OUT = Path(__file__).parent / "figures"
OUT.mkdir(exist_ok=True)

BLUE, AMBER, GREEN, GREY, RED = "#4a6cf7", "#e0a100", "#22a06b", "#555555", "#d64545"


def box(ax, x, y, w, h, text, color, fontsize=11, fill="white"):
    ax.add_patch(FancyBboxPatch((x - w / 2, y - h / 2), w, h, boxstyle="round,pad=0.02,rounding_size=0.08",
                                linewidth=2, edgecolor=color, facecolor=fill))
    ax.text(x, y, text, ha="center", va="center", fontsize=fontsize, color="#222222", wrap=True)


def arrow(ax, x1, y1, x2, y2, color=GREY, style="-|>", rad=0.0, lw=1.6):
    ax.annotate("", xy=(x2, y2), xytext=(x1, y1),
                arrowprops=dict(arrowstyle=style, color=color, lw=lw, connectionstyle=f"arc3,rad={rad}"))


def state_diagram():
    fig, ax = plt.subplots(figsize=(8.6, 3.4))
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 4)
    ax.axis("off")

    states = [(1.4, "Created (0)", BLUE), (5.0, "Shipped (1)", AMBER), (8.6, "Delivered (2)", GREEN)]
    for x, label, color in states:
        box(ax, x, 2.3, 2.2, 0.9, label, color, fontsize=12)

    arrow(ax, 2.5, 2.3, 3.9, 2.3, color=BLUE, lw=2)
    ax.text(3.2, 2.95, "shipProduct(id)\nseller only", ha="center", fontsize=8.5)
    arrow(ax, 6.1, 2.3, 7.5, 2.3, color=GREEN, lw=2)
    ax.text(6.8, 2.95, "confirmDelivery(id, proof)\nbuyer + valid ZK proof", ha="center", fontsize=8.5)

    # The assignment's example of a forbidden move, drawn below and crossed out.
    arrow(ax, 8.4, 1.82, 5.2, 1.82, color=RED, rad=-0.35, lw=1.3)
    ax.text(6.8, 1.12, "X", ha="center", va="center", fontsize=16, color=RED, fontweight="bold")
    ax.text(5.0, 0.35, "Reverts: Delivered -> Shipped,  Created -> Delivered (skip),  Shipped -> Shipped (repeat)",
            ha="center", fontsize=9, color=RED,
            bbox=dict(boxstyle="round", fc="#fdeeee", ec=RED))

    ax.text(5.0, 3.65, "Rule: uint8(newStatus) == uint8(current) + 1", ha="center", fontsize=10.5,
            family="monospace", color="#222222")
    fig.tight_layout()
    fig.savefig(OUT / "state_diagram.png", dpi=200)
    plt.close(fig)


def flow_diagram():
    fig, ax = plt.subplots(figsize=(8.6, 4.6))
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 6.2)
    ax.axis("off")

    lanes = [(1.0, "Seller\n(browser + MetaMask)", BLUE), (3.7, "ProductTracking\n(contract)", GREY),
             (6.3, "Groth16Verifier\n(contract)", GREY), (9.0, "Buyer\n(browser + MetaMask)", GREEN)]
    for x, label, color in lanes:
        box(ax, x, 5.7, 1.9, 0.75, label, color, fontsize=8.5)
        ax.plot([x, x], [0.2, 5.3], color="#bbbbbb", lw=1, ls="--", zorder=0)

    steps = [
        (4.7, 1.0, 3.7, "1. createProduct(name, buyer,\n    Poseidon(secret))"),
        (4.1, 1.0, 9.0, "2. secret as QR code, inside the box (off-chain)"),
        (3.4, 1.0, 3.7, "3. shipProduct(id)"),
        (2.6, 9.0, 3.7, "4. browser builds proof; confirmDelivery(id, a, b, c)"),
        (1.8, 3.7, 6.3, "5. verifyProof(a, b, c,\n    [commitment, id, msg.sender])"),
        (1.0, 6.3, 3.7, "6. true"),
        (0.4, 3.7, 3.7, ""),
    ]
    for y, x1, x2, label in steps:
        if x1 == x2:
            continue
        color = GREEN if x1 == 9.0 else (BLUE if x1 == 1.0 else GREY)
        arrow(ax, x1, y, x2, y, color=color, lw=1.6)
        ax.text((x1 + x2) / 2, y + 0.12, label, ha="center", va="bottom", fontsize=8)
    ax.text(3.7, 0.35, "7. status = Delivered, event StatusChanged", ha="center", fontsize=8.5,
            bbox=dict(boxstyle="round", fc="#e8f6ef", ec=GREEN))
    fig.tight_layout()
    fig.savefig(OUT / "flow_diagram.png", dpi=200)
    plt.close(fig)


if __name__ == "__main__":
    state_diagram()
    flow_diagram()
    print("Saved figures to", OUT)
