# HoloPrint Fixer for Geyser

Many Java-Bedrock crossplay servers use [Geyser](https://geysermc.org), a free and open-source proxy allowing Bedrock players to join Java servers. Most Geyser servers use [GeyserIntegratedPack](https://github.com/GeyserMC/GeyserIntegratedPack), a small resource pack which adds missing visual features to Bedrock.

However, GeyserIntegratedPack overrides the armour stand entity, meaning that HoloPrint packs using the armour stand will not work at all. Some other files are overwritten as well.

Fortunately, it is possible to circumvent this with a resource pack. This resource pack has the same UUID as GeyserIntegratedPack which tricks Minecraft Bedrock into not applying the real GeyserIntegratedPack. It contains all files from the real GeyserIntegratedPack except the ones that cause HoloPrint to break, ensuring minimal disruption.

Huge credit must go to [lightningimj](https://github.com/lightningimj) for [discovering this fix](https://github.com/SuperLlama88888/holoprint/issues/424). It is by far the most effective solution for this problem.

## Usage
[Please visit the HoloPrint Wiki for full usage instructions.](https://holoprint-mc.github.io/wiki/geyser-fix)
