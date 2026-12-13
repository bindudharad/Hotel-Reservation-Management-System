"""
Generate a high-resolution, publication-quality ER Diagram for
Hotel Reservation Management System (hotel_reservation_db).
"""
import os
import matplotlib.pyplot as plt
import matplotlib.patches as patches

def draw_entity(ax, x, y, width, title, rows, header_color="#1E3A5F"):
    row_h = 0.42
    header_h = 0.52
    total_h = header_h + len(rows) * row_h

    # Drop shadow
    shadow = patches.FancyBboxPatch(
        (x + 0.06, y - total_h - 0.06), width, total_h,
        boxstyle="round,pad=0.02,rounding_size=0.12",
        facecolor="#CBD5E1", edgecolor="none", zorder=1
    )
    ax.add_patch(shadow)

    # Outer container
    box = patches.FancyBboxPatch(
        (x, y - total_h), width, total_h,
        boxstyle="round,pad=0.02,rounding_size=0.12",
        facecolor="#FFFFFF", edgecolor="#334155", linewidth=1.6, zorder=2
    )
    ax.add_patch(box)

    # Header bar
    header = patches.FancyBboxPatch(
        (x, y - header_h), width, header_h,
        boxstyle="round,pad=0.02,rounding_size=0.12",
        facecolor=header_color, edgecolor="#334155", linewidth=1.6, zorder=3
    )
    ax.add_patch(header)
    # Square off bottom corners of header
    rect_fix = patches.Rectangle(
        (x - 0.02, y - header_h - 0.02), width + 0.04, 0.16,
        facecolor=header_color, edgecolor="none", zorder=3
    )
    ax.add_patch(rect_fix)

    ax.text(
        x + width / 2, y - header_h / 2 + 0.02, title,
        ha="center", va="center", color="white",
        fontsize=12, fontweight="bold", family="DejaVu Sans", zorder=4
    )

    for idx, (key_badge, attr_name, attr_type) in enumerate(rows):
        ry = y - header_h - (idx + 0.5) * row_h
        if idx > 0:
            ax.plot([x, x + width], [y - header_h - idx * row_h, y - header_h - idx * row_h],
                    color="#E2E8F0", linewidth=0.9, zorder=3)

        # Key badge
        if key_badge == "PK":
            badge_col = "#FEF3C7"
            txt_col = "#92400E"
        elif key_badge == "FK":
            badge_col = "#DBEAFE"
            txt_col = "#1E40AF"
        elif key_badge == "UK":
            badge_col = "#EDE9FE"
            txt_col = "#5B21B6"
        else:
            badge_col = None
            txt_col = "#64748B"

        if badge_col:
            badge = patches.FancyBboxPatch(
                (x + 0.12, ry - 0.13), 0.44, 0.26,
                boxstyle="round,pad=0.02,rounding_size=0.06",
                facecolor=badge_col, edgecolor="none", zorder=4
            )
            ax.add_patch(badge)
            ax.text(
                x + 0.34, ry, key_badge,
                ha="center", va="center", color=txt_col,
                fontsize=7.5, fontweight="bold", family="DejaVu Sans", zorder=5
            )

        weight = "bold" if key_badge in ("PK", "FK") else "normal"
        ax.text(
            x + 0.68, ry, attr_name,
            ha="left", va="center", color="#0F172A",
            fontsize=9.5, fontweight=weight, family="DejaVu Sans", zorder=4
        )
        ax.text(
            x + width - 0.14, ry, attr_type,
            ha="right", va="center", color="#475569",
            fontsize=8.2, family="DejaVu Sans", zorder=4
        )

    return total_h


def draw_connector(ax, p1, p2, label, card1="1", card2="N", rad=0.0):
    ax.annotate(
        "", xy=p2, xytext=p1,
        arrowprops=dict(
            arrowstyle="-|>", color="#1E3A5F", lw=1.8,
            connectionstyle=f"arc3,rad={rad}", shrinkA=2, shrinkB=2
        ),
        zorder=1
    )
    mx = (p1[0] + p2[0]) / 2
    my = (p1[1] + p2[1]) / 2 + (0.22 if rad == 0 else -0.35)
    ax.text(
        mx, my, label,
        ha="center", va="center", fontsize=8.5, fontweight="bold",
        color="#1E3A5F",
        bbox=dict(boxstyle="round,pad=0.22", facecolor="#F1F5F9", edgecolor="#94A3B8", lw=0.8),
        zorder=6
    )
    # Cardinality markers near endpoints
    dx = p2[0] - p1[0]
    dy = p2[1] - p1[1]
    c1x = p1[0] + 0.12 * dx
    c1y = p1[1] + 0.12 * dy + 0.18
    c2x = p2[0] - 0.12 * dx
    c2y = p2[1] - 0.12 * dy + 0.18
    ax.text(c1x, c1y, card1, ha="center", va="center", fontsize=9, fontweight="bold",
            color="#B91C1C", bbox=dict(boxstyle="circle,pad=0.15", facecolor="#FEE2E2", edgecolor="none"), zorder=6)
    ax.text(c2x, c2y, card2, ha="center", va="center", fontsize=9, fontweight="bold",
            color="#B91C1C", bbox=dict(boxstyle="circle,pad=0.15", facecolor="#FEE2E2", edgecolor="none"), zorder=6)


def main():
    fig, ax = plt.subplots(figsize=(14, 9.4), dpi=300)
    ax.set_xlim(0, 14)
    ax.set_ylim(0, 9.4)
    ax.axis("off")
    fig.patch.set_facecolor("#F8FAFC")
    ax.set_facecolor("#F8FAFC")

    # Title banner
    ax.text(
        7.0, 8.95,
        "Entity-Relationship (ER) Diagram — Hotel Reservation Management System",
        ha="center", va="center", fontsize=15, fontweight="bold", color="#0F172A", family="DejaVu Sans"
    )
    ax.text(
        7.0, 8.58,
        "Database: hotel_reservation_db (MySQL 8.x)  |  4 Core Tables in 3NF  |  SIT AI & DS – B1 (Team 3)",
        ha="center", va="center", fontsize=9.5, color="#475569", family="DejaVu Sans"
    )

    # Entities
    # Top Left: RoomType
    draw_entity(
        ax, x=0.7, y=7.9, width=4.1, title="RoomType",
        rows=[
            ("PK", "type_id", "INT AUTO_INC"),
            ("UK", "type_name", "VARCHAR(50) NN"),
            ("", "price_per_night", "DECIMAL(10,2) > 0"),
        ],
        header_color="#1E3A5F"
    )

    # Top Right: Room
    draw_entity(
        ax, x=9.1, y=7.9, width=4.2, title="Room",
        rows=[
            ("PK", "room_no", "INT"),
            ("FK", "type_id", "INT -> RoomType"),
            ("", "floor", "INT CHECK >= 0"),
            ("", "status", "ENUM('Avail','Occ','Maint')"),
        ],
        header_color="#0F766E"
    )

    # Bottom Left: Customer
    draw_entity(
        ax, x=0.7, y=3.9, width=4.1, title="Customer",
        rows=[
            ("PK", "customer_id", "INT AUTO_INC"),
            ("", "name", "VARCHAR(100) NN"),
            ("UK", "phone", "VARCHAR(15) NN"),
            ("UK", "email", "VARCHAR(100) NN"),
        ],
        header_color="#4338CA"
    )

    # Bottom Right: Reservation
    draw_entity(
        ax, x=8.8, y=4.4, width=4.5, title="Reservation",
        rows=[
            ("PK", "res_id", "INT AUTO_INC"),
            ("FK", "customer_id", "INT -> Customer"),
            ("FK", "room_no", "INT -> Room"),
            ("", "check_in", "DATE NOT NULL"),
            ("", "check_out", "DATE (> check_in)"),
            ("", "status", "ENUM('Conf','In','Out','Canc')"),
        ],
        header_color="#9A3412"
    )

    # Relationships
    # RoomType (1) ---> (N) Room
    draw_connector(ax, (4.82, 7.05), (9.08, 7.05), "classifies (1 : N)", "1", "N")

    # Room (1) ---> (N) Reservation
    draw_connector(ax, (11.15, 5.65), (11.15, 4.44), "assigned_to (1 : N)", "1", "N")

    # Customer (1) ---> (N) Reservation
    draw_connector(ax, (4.82, 2.7), (8.78, 2.7), "makes (1 : N)", "1", "N")

    # Legend & View note
    legend_box = patches.FancyBboxPatch(
        (0.7, 0.28), 12.6, 0.65,
        boxstyle="round,pad=0.02,rounding_size=0.1",
        facecolor="#FFFFFF", edgecolor="#CBD5E1", linewidth=1.2, zorder=2
    )
    ax.add_patch(legend_box)
    ax.text(
        1.0, 0.60,
        "Legend:  [PK] Primary Key    [FK] Foreign Key    [UK] Unique Key    NN = NOT NULL    "
        "Constraints: CHECK (check_out > check_in), CHECK (price_per_night > 0)    "
        "View: vw_customer_bill",
        ha="left", va="center", fontsize=8.5, color="#334155", family="DejaVu Sans", zorder=3
    )

    os.makedirs("docs/screenshots", exist_ok=True)
    out1 = "docs/ER_Diagram.png"
    out2 = "docs/screenshots/01_ER_Diagram.png"
    plt.tight_layout(pad=0.3)
    plt.savefig(out1, dpi=300, facecolor=fig.get_facecolor())
    plt.savefig(out2, dpi=300, facecolor=fig.get_facecolor())
    plt.close()
    print(f"Saved {out1} and {out2}")


if __name__ == "__main__":
    main()
