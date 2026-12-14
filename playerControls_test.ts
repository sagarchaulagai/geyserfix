import assert from "node:assert/strict";
import { Molang } from "npm:molang@2.0.1";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { processPack } from "./build.ts";

const players = "render_controllers/player.render_controllers.json";
const animations = "animation_controllers/holoprint.player.animation_controllers.json";
const stands = "render_controllers/armor_stand.render_controllers.json";
const entity = "entity/armor_stand.entity.json";
const header = { uuid: "test-pack", version: [1, 1, 6] };
const map = { geometry: "Geometry.default" };
const json = (obj: unknown) => strToU8(JSON.stringify(obj));

async function build() {
	const pack = zipSync({
		"manifest.json": json({ header, modules: [{ version: [1, 1, 6] }] }),
		[entity]: json({}),
		[stands]: json({ render_controllers: { "controller.render.armor_stand": { textures: ["texture.default"] } } }),
		[players]: json({ render_controllers: {
			"controller.render.player.map": map,
			"controller.render.player.first_person": {},
			"controller.render.player.third_person": {}
		} })
	});
	return unzipSync((await processPack(pack)).transformedBuffer);
}

Deno.test("keeps the Geyser identity and map, leaves structure entities to HoloPrint", async () => {
	const files = await build();
	const manifest = JSON.parse(strFromU8(files["manifest.json"]));
	assert.equal(manifest.header.uuid, header.uuid);
	assert.deepEqual(manifest.header.version, header.version);
	assert.deepEqual(manifest.modules[0].version, [100, 0, 0]);
	assert(manifest.header.description.includes("Made by rehesagar"));
	assert(manifest.header.description.includes("https://www.youtube.com/@rehesagar"));
	assert(strFromU8(files["HoloPrint-credits.txt"]).includes("lightningimj"));
	assert(!files[entity]);
	assert.deepEqual(JSON.parse(strFromU8(files[players])).render_controllers["controller.render.player.map"], map);
	const rebuilt = await processPack(zipSync(files));
	assert.deepEqual(unzipSync(rebuilt.transformedBuffer), files);
});

Deno.test("an existing Geyser player root is patched once without losing animations", async () => {
	const files = await build();
	const path = "animation_controllers/player.animation_controllers.json";
	const data = JSON.parse(strFromU8(files[animations]));
	const states = data.animation_controllers["controller.animation.player.root"].states;
	states.first_person.animations.push("geyser_animation");
	states.first_person.transitions[0].paperdoll = "variable.is_paperdoll";
	files[path] = json(data);
	const updated = unzipSync((await processPack(zipSync(files))).transformedBuffer);
	assert(!updated[animations]);
	const patched = JSON.parse(strFromU8(updated[path])).animation_controllers["controller.animation.player.root"].states;
	assert(patched.first_person.animations.includes("geyser_animation"));
	for(const view of ["first_person", "third_person"]) {
		assert.equal(patched[view].transitions[0].paperdoll.split("q.is_local_player").length, 2);
	}
});

Deno.test("both perspectives publish one local action across animation and render passes", async () => {
	const files = await build();
	const render = JSON.parse(strFromU8(files[players])).render_controllers;
	const states = JSON.parse(strFromU8(files[animations])).animation_controllers["controller.animation.player.root"].states;
	for(const view of ["first_person", "third_person"]) {
		const animate = states[view].transitions[0].paperdoll;
		const draw = render[`controller.render.player.${view}`].textures[0];
		for(const [item, normal, sneak = normal] of [
			["stick", 13], ["brick", 4], ["leather", 2, 3], ["feather", 3, 2], ["amethyst_shard", 5, 6],
			["white_dye", 7], ["iron_ingot", 8], ["flint", 9], ["copper_ingot", 10, 11], ["arrow", 0, 1],
			["paper", 12], ["dirt", -1]
		]) {
			for(const crouch of [0, 1]) {
				const player = new Molang({
					query: { is_in_ui: 0, is_local_player: 1, time_stamp: 100, is_sneaking: crouch,
						is_item_name_any: (_: string, name: string) => Number(name === "minecraft:" + item) },
					variable: { attack_time: 0.2, is_paperdoll: 0 }, texture: { default: 123 }
				});
				// The interpreter expects numeric flags when applying logical negation.
				for(let i = 0; i < 10; i++) player.execute(`v.hologram_backup_empty_${i}=1;`);
				assert.equal(player.execute(animate), 0);
				assert.equal(player.execute("t.player_action"), crouch ? sneak : normal);
				assert.equal(player.execute(draw), 123);
				assert.equal(player.execute("t.player_action_counter"), normal === -1 ? 0 : 1);
				player.execute("q.is_local_player=0;v.player_action=-1;v.player_action_counter=0;");
				player.execute(animate);
				player.execute(draw);
				assert.equal(player.execute("t.player_action"), crouch ? sneak : normal);
			}
		}
	}
});

Deno.test("stand fallback handles a missed stick swing exactly once and respects the bone", async () => {
	const files = await build();
	const draw = JSON.parse(strFromU8(files[stands])).render_controllers["controller.render.armor_stand"].textures[0];
	for(const [pitch, yaw, x, y, z] of [[0, 0, 0, 0, 1], [0, 180, 0, 0, -1], [0, 90, -1, 0, 0],
		[0, -90, 1, 0, 0], [-45, 0, 0, 1, 0], [45, 0, 0, -1, 0]]) {
		let bone = 0;
		const stand = new Molang({
			query: { is_in_ui: 0, is_item_name_any: () => bone, camera_rotation: (axis: number) => axis ? yaw : pitch },
			texture: { default: 123 }
		});
		stand.execute("v.hologram_activated=1;v.hologram.rendering=1;t.player_action=13;t.player_action_counter=1;");
		stand.execute("v.hologram.offset_x=0;v.hologram.offset_y=0;v.hologram.offset_z=0;");
		assert.equal(stand.execute(draw), 123);
		stand.execute(draw);
		bone = 1;
		stand.execute("t.player_action_counter=2;");
		stand.execute(draw);
		assert.deepEqual(["x", "y", "z"].map(axis => stand.execute("v.hologram.offset_" + axis)), [x, y, z]);
		assert.equal(stand.execute("v.player_action_counter"), 2);
	}
});
