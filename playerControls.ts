import { strFromU8, strToU8, type Unzipped } from "fflate";
import { CHANNEL, CREATOR } from "./branding.ts";
import renderTemplate from "./templates/player.render_controllers.json" with { type: "json" };
import animationTemplate from "./templates/player.animation_controllers.json" with { type: "json" };

// Adapted from HoloPrint's entityScripts.molang.js (SuperLlama88888, CC BY-NC-SA 4.0).
// These action numbers are consumed by the unmodified HoloPrint 1.4.0 entity scripts.
// Each entry gives the action when standing, then the optional action when sneaking.
const bindings: [string, number, number?][] = [
	["brick", 4],
	["amethyst_shard", 5, 6],
	["white_dye", 7],
	["iron_ingot", 8],
	["leather", 2, 3],
	["feather", 3, 2],
	["flint", 9],
	["stick", 13],
	["copper_ingot", 10, 11],
	["arrow", 0, 1],
	["paper", 12]
];

function itemActions(): string {
	return bindings.reduceRight((next, [item, normal, sneaking]) => {
		const action = sneaking === undefined ? `v.new_action=${normal};`
			: `q.is_sneaking?{v.new_action=${sneaking};}:{v.new_action=${normal};};`;
		const otherwise = next ? `:{${next}}` : "";
		return `q.is_item_name_any('slot.weapon.mainhand','minecraft:${item}')?{${action}}${otherwise};`;
	}, "");
}

// The fixer takes priority over the official player renderer, including its ten default backup slots.
function backupSlot(i: number): string {
	return `
		v.hologram_backup_empty_${i}=v.hologram_backup_empty_${i}??true;
		(t.hologram_backup_empty_${i}??-1)==-1?{
			t.hologram_backup_empty_${i}=v.hologram_backup_empty_${i};
			!v.hologram_backup_empty_${i}?{t.hologram_backup_${i}=v.hologram_backup_${i};};
		}:{
			v.hologram_backup_empty_${i}=t.hologram_backup_empty_${i};
			!t.hologram_backup_empty_${i}?{v.hologram_backup_${i}=t.hologram_backup_${i};};
		};
	`;
}

// Both passes share attack state. Another player's render must never clear the local action.
function playerScript(backupSlots: number): string {
	return `
		q.is_local_player && !q.is_in_ui && !(v.map_face_icon??0) && !(v.is_paperdoll??0)?{
			v.player_action_counter=v.player_action_counter??0;
			v.last_player_action_time=v.last_player_action_time??0;
			v.player_action=v.player_action??-1;
			v.new_action=-1;
			v.last_attack_time=v.last_attack_time??0;
			v.attack=v.attack_time>0 && (v.last_attack_time==0 || v.attack_time<v.last_attack_time);
			v.last_attack_time=v.attack_time;
			v.attack?{${itemActions()}};
			v.new_action!=-1?{
				v.player_action=v.new_action;
				v.new_action=-1;
				v.player_action_counter=v.player_action_counter+1;
				v.last_player_action_time=q.time_stamp;
			};
			q.time_stamp-v.last_player_action_time>40?{v.player_action=-1;};
			t.player_action=v.player_action;
			t.player_action_counter=v.player_action_counter;
			${Array.from({ length: backupSlots }, (_, i) => backupSlot(i)).join("")}
		};
	`.replaceAll(/\s/g, "");
}

// Official packs don't store a pending action between render and pre_animation.
// A stick move needs no structure-specific data, so an active stand can consume a
// missed swing here. Share the official receiver's counter to avoid a second move.
function installStickFallback(files: Unzipped): void {
	const path = "render_controllers/armor_stand.render_controllers.json";
	if(!files[path]) return;
	const file = JSON.parse(strFromU8(files[path]));
	const stand = file.render_controllers["controller.render.armor_stand"];
	if(stand?.textures?.[0]?.toLowerCase() !== "texture.default") return;
	const move = `
		!q.is_in_ui && (v.hologram_activated??0) && (t.player_action??-1)==13 &&
		(t.player_action_counter??0)>0 && (v.player_action_counter??0)!=t.player_action_counter?{
			v.player_action_counter=t.player_action_counter;
			v.hologram.rendering && !q.is_item_name_any('slot.weapon.mainhand','minecraft:bone')?{
				v.player_has_interacted=true;
				t.hp_pitch=q.camera_rotation(0);
				t.hp_yaw=q.camera_rotation(1);
				t.hp_pitch<=-38?{v.hologram.offset_y=v.hologram.offset_y+1;}:
				{t.hp_pitch>=38?{v.hologram.offset_y=v.hologram.offset_y-1;}:
				{t.hp_yaw>-45 && t.hp_yaw<=45?{v.hologram.offset_z=v.hologram.offset_z+1;}:
				{t.hp_yaw>45 && t.hp_yaw<=135?{v.hologram.offset_x=v.hologram.offset_x-1;}:
				{t.hp_yaw>-135 && t.hp_yaw<=-45?{v.hologram.offset_x=v.hologram.offset_x+1;}:
				{v.hologram.offset_z=v.hologram.offset_z-1;};};};};};
			};
		};
	`.replaceAll(/\s/g, "");
	stand.textures[0] = move + "return texture.default;";
	files[path] = strToU8(JSON.stringify(file));
}

export function installPlayerControls(files: Unzipped): void {
	installStickFallback(files);
	const renderPath = "render_controllers/player.render_controllers.json";
	const render = structuredClone(renderTemplate);
	// Versions 1.1.4 and 1.1.5 already supply the player root. Patch that root
	// in place so their other animation changes survive and only one root is loaded.
	const upstreamPath = "animation_controllers/player.animation_controllers.json";
	const fallbackPath = "animation_controllers/holoprint.player.animation_controllers.json";
	const upstream = files[upstreamPath] && JSON.parse(strFromU8(files[upstreamPath]));
	const hasRoot = upstream?.animation_controllers?.["controller.animation.player.root"];
	const animation = hasRoot ? upstream : structuredClone(animationTemplate);
	const states = animation.animation_controllers["controller.animation.player.root"].states;
	for(const view of ["first_person", "third_person"] as const) {
		const player = render.render_controllers[`controller.render.player.${view}`];
		player.textures[0] = `${playerScript(10)}return ${player.textures[0]};`;
		const transition = states[view].transitions[0];
		const script = playerScript(0);
		if(!transition.paperdoll.startsWith(script)) {
			transition.paperdoll = script + (transition.paperdoll.endsWith(";") ? transition.paperdoll : `return ${transition.paperdoll};`);
		}
	}

	// Keep Geyser's map and any unrelated controllers in the same file.
	const existing = files[renderPath] ? JSON.parse(strFromU8(files[renderPath])) : render;
	Object.assign(existing.render_controllers, render.render_controllers);
	files[renderPath] = strToU8(JSON.stringify(existing));
	if(hasRoot) delete files[fallbackPath];
	files[hasRoot ? upstreamPath : fallbackPath] = strToU8(JSON.stringify(animation));
	files["HoloPrint-credits.txt"] = strToU8(
		`Item Controls edition made by ${CREATOR} | ${CHANNEL}\n` +
		"Based on HoloPrint-MC/geyserfix (https://github.com/HoloPrint-MC/geyserfix). Original Geyser workaround by lightningimj.\n" +
		"Player controls adapted from HoloPrint by SuperLlama88888 (https://github.com/SuperLlama88888/holoprint).\n" +
		"Modified for local player input on Geyser. CC BY-NC-SA 4.0 https://creativecommons.org/licenses/by-nc-sa/4.0/\n" +
		"Player controller templates based on Mojang's Bedrock samples (https://github.com/Mojang/bedrock-samples).\n"
	);
}
