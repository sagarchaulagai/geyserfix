# HoloPrint Fixer for Geyser

Many Java-Bedrock crossplay servers use [Geyser](https://geysermc.org), a free and open-source proxy allowing Bedrock players to join Java servers. Many Geyser servers use [GeyserIntegratedPack](https://github.com/GeyserMC/GeyserIntegratedPack), a small resource pack which adds missing visual features to Bedrock.

However, GeyserIntegratedPack overrides the armour stand entity, meaning that HoloPrint packs using the armour stand will not work at all.

This resource pack is the best solution for this problem. It has the same UUID for GeyserIntegratedPack which tricks Minecraft Bedrock into not applying the real GeyserIntegratedPack. It contains all files from the real GeyserIntegratedPack except the ones that cause HoloPrint to break, ensuring minimal disruption.

Simply [download this pack](https://holoprint-mc.github.io/geyserfix) and apply it in Global Resources. Whenever you join a Geyser server that uses GeyserIntegratedPack, this pack will override it, allowing you to use HoloPrint.

Huge credit must go to [lightningimj](https://github.com/lightningimj) for [discovering this fix](https://github.com/SuperLlama88888/holoprint/issues/424). It is by far the most effective solution for this problem.
