# HoloPrint Fixer for Geyser

**Item Controls edition** · Made by [rehesagar](https://www.youtube.com/@rehesagar)

[Download the fixer](https://github.com/sagarchaulagai/geyserfix/releases) · [Create a HoloPrint pack](https://holoprint-mc.github.io/) · [YouTube](https://www.youtube.com/@rehesagar)

Use your existing HoloPrint structures on Minecraft Bedrock when joining a Java server through Geyser. This edition addresses two problems. The server pack can prevent the hologram from appearing, and nearby players can interrupt item controls even when the hologram is visible.

You need **one fixer matching the server version** and **one HoloPrint structure pack**. You can switch structures without reinstalling the fixer.

## Installation

1. Join the server once, then leave. In Minecraft, open **Settings → Storage → Cached Data** and find **GeyserIntegratedPack**. Write down its version before removing that cached pack.
2. Open [Releases](https://github.com/sagarchaulagai/geyserfix/releases) and select the **same version**. For example, a server using 1.1.6 needs the v1.1.6 fixer. Download the `.mcpack` under **Assets**.
3. If you already have a fixer for that version, deactivate it and remove it under **Settings → Storage → Resource Packs**. Keep your structure packs.
4. Open the downloaded `.mcpack` in Minecraft. In **Settings → Global Resources → Active**, arrange the packs in this order.

   | Priority | Pack |
   | --- | --- |
   | Top | HoloPrint Fixer for Geyser — Item Controls |
   | Below | Your structure from the [official HoloPrint website](https://holoprint-mc.github.io/) |

5. Rejoin the server. Once the hologram appears, look in the direction you want to move it and swing a stick in the air. The hologram should move one block.

## Item controls

Swing while holding the item. For actions with two directions, sneaking reverses the action.

| Item | Action |
| --- | --- |
| Stick | Move one block in the direction you look |
| Leather | Go up a layer, or down while sneaking |
| Feather | Go down a layer, or up while sneaking |
| Brick | Show or hide the hologram |
| Amethyst shard | Increase or decrease opacity |
| Copper ingot | Rotate clockwise or counterclockwise |
| Flint | Switch layer mode |
| White dye | Toggle the colour tint |
| Iron ingot | Toggle block validation |
| Arrow | Switch structures in a pack containing multiple structures |
| Paper | Request a settings backup |

This edition uses HoloPrint 1.4.0's default player bindings and ten backup slots. These override custom player bindings and backup counts. Your structure pack supplies the hologram, UI and armour stand behaviour.

## Troubleshooting

- **Duplicate pack on import** — The old and new fixers share a pack ID. Remove the old fixer for that version before importing again.
- **No hologram** — Check the server pack version and active pack order. If GeyserIntegratedPack is missing from Cached Data, see the [Geyser setup guide](https://holoprint-mc.github.io/wiki/geyser-fix).
- **Hologram appears but ignores swings** — Check that the stand is not holding a bone and that only one structure pack is active. Try disabling the paper doll. Bedrock can still drop inputs on some servers. See the [HoloPrint controls guide](https://holoprint-mc.github.io/wiki/hologram-controls).

## Build from source

With [Deno](https://deno.com/) installed, run these commands from the repository root.

```sh
deno task test
deno task build --file path/to/GeyserIntegratedPack.mcpack
```

Local builds also accept an existing fixer and need no GitHub token. The output is `dist/HoloPrint-Fixer-for-Geyser-v<version>.mcpack`.

GitHub Actions tests the controllers and builds matching packs from [GeyserIntegratedPack](https://github.com/GeyserMC/GeyserIntegratedPack) on pushes to main and daily. To replace published versions, run the sync workflow manually with **Rerelease old versions** selected.

## Credits

- [rehesagar](https://www.youtube.com/@rehesagar) maintains this Item Controls edition. It checks local player swings during animation and rendering and adds a fallback for missed stick movement.
- [HoloPrint-MC/geyserfix](https://github.com/HoloPrint-MC/geyserfix) provides the original fixer. [lightningimj](https://github.com/lightningimj) discovered the [Geyser workaround](https://github.com/SuperLlama88888/holoprint/issues/424).
- The control scripts adapt [HoloPrint](https://github.com/SuperLlama88888/holoprint) by SuperLlama88888 under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- Player controller templates are based on [Mojang's Bedrock samples](https://github.com/Mojang/bedrock-samples/tree/v1.26.60.24-preview/resource_pack). The generated pack retains GeyserMC's licence.
