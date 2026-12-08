package com.cineverse.jme3;

import com.jme3.asset.AssetManager;
import com.jme3.material.Material;
import com.jme3.math.ColorRGBA;
import com.jme3.math.FastMath;
import com.jme3.math.Quaternion;
import com.jme3.math.Vector3f;
import com.jme3.scene.Geometry;
import com.jme3.scene.Node;
import com.jme3.scene.shape.Box;
import com.jme3.scene.shape.Cylinder;

/**
 * Builds curved stadium-style tiers, plush red fabric seats with recessed charcoal center panels,
 * matte black armrests with cup holders, grey carpeted right-side steps, and red step lights.
 */
public class SeatingBuilder {

    private final AssetManager assetManager;

    public SeatingBuilder(AssetManager assetManager) {
        this.assetManager = assetManager;
    }

    public Node build() {
        Node seatingRoot = new Node("SeatingRoot");

        Material seatRedMat = createLitMat(TheatreConfig.SEAT_RED, 0.78f);
        Material centerCharcoalMat = createLitMat(TheatreConfig.SEAT_CENTER_CHARCOAL, 0.88f);
        Material armrestBlackMat = createLitMat(TheatreConfig.ARMREST_BLACK, 0.45f);
        Material carpetGreyMat = createLitMat(TheatreConfig.CARPET_GREY, 0.95f);
        Material floorDarkMat = createLitMat(TheatreConfig.FLOOR_DARK, 0.85f);

        Material stepLightMat = new Material(assetManager, "Common/MatDefs/Misc/Unshaded.j3md");
        stepLightMat.setColor("Color", TheatreConfig.STEP_LIGHT_RED);

        // Clean dark lower-left aisle/walkway
        Geometry leftAisle = new Geometry("LeftAisle", new Box(TheatreConfig.AISLE_LEFT_OFFSET, 0.05f, TheatreConfig.HALL_DEPTH * 0.55f));
        leftAisle.setMaterial(floorDarkMat);
        leftAisle.setLocalTranslation(-TheatreConfig.HALL_WIDTH * 0.42f, 0.02f, TheatreConfig.HALL_DEPTH * 0.45f);
        seatingRoot.attachChild(leftAisle);

        float rightStepsX = (TheatreConfig.SEATS_PER_ROW * TheatreConfig.SEAT_SPACING) * 0.5f + 1.15f;

        for (int r = 0; r < TheatreConfig.ROW_COUNT; r++) {
            float tierY = r * TheatreConfig.STEP_HEIGHT;
            float tierZ = 2.0f + r * TheatreConfig.ROW_SPACING;

            // Tiered platform
            float tierWidth = (TheatreConfig.SEATS_PER_ROW * TheatreConfig.SEAT_SPACING) + 1.4f;
            Geometry tierBlock = new Geometry("Tier-" + r, new Box(tierWidth * 0.5f, (tierY + 0.36f) * 0.5f, TheatreConfig.ROW_SPACING * 0.5f));
            tierBlock.setMaterial(floorDarkMat);
            tierBlock.setLocalTranslation(0.2f, (tierY + 0.36f) * 0.5f - 0.18f, tierZ);
            seatingRoot.attachChild(tierBlock);

            // Right-side grey carpeted step riser + bright red rectangular step light + directional arrow
            Geometry stepCarpet = new Geometry("StepCarpet-" + r, new Box(0.85f, (tierY + 0.36f) * 0.5f, TheatreConfig.ROW_SPACING * 0.5f));
            stepCarpet.setMaterial(carpetGreyMat);
            stepCarpet.setLocalTranslation(rightStepsX, (tierY + 0.36f) * 0.5f - 0.18f, tierZ);
            seatingRoot.attachChild(stepCarpet);

            Geometry stepLight = new Geometry("StepLight-" + r, new Box(0.28f, 0.032f, 0.02f));
            stepLight.setMaterial(stepLightMat);
            stepLight.setLocalTranslation(rightStepsX, tierY + 0.14f, tierZ - TheatreConfig.ROW_SPACING * 0.5f - 0.01f);
            seatingRoot.attachChild(stepLight);

            // Small directional arrow indicator beside step light
            Geometry arrowTick = new Geometry("StepArrow-" + r, new Box(0.04f, 0.04f, 0.02f));
            arrowTick.setMaterial(stepLightMat);
            arrowTick.setLocalRotation(new Quaternion().fromAngleAxis(FastMath.QUARTER_PI, Vector3f.UNIT_Z));
            arrowTick.setLocalTranslation(rightStepsX - 0.36f, tierY + 0.14f, tierZ - TheatreConfig.ROW_SPACING * 0.5f - 0.015f);
            seatingRoot.attachChild(arrowTick);

            // Gently curved row of plush red seats
            for (int c = 0; c < TheatreConfig.SEATS_PER_ROW; c++) {
                float offsetIndex = c - (TheatreConfig.SEATS_PER_ROW - 1) * 0.5f;
                float x = offsetIndex * TheatreConfig.SEAT_SPACING + 0.2f;
                float curveZ = (offsetIndex * offsetIndex) * TheatreConfig.ROW_CURVE_STRENGTH;
                float angleY = -offsetIndex * 0.022f;

                Node seat = buildSingleSeat(r, c, seatRedMat, centerCharcoalMat, armrestBlackMat);
                seat.setLocalTranslation(x, tierY + 0.18f, tierZ + curveZ);
                seat.setLocalRotation(new Quaternion().fromAngleAxis(angleY, Vector3f.UNIT_Y));
                seatingRoot.attachChild(seat);
            }
        }

        return seatingRoot;
    }

    private Node buildSingleSeat(int r, int c, Material redMat, Material centerMat, Material blackMat) {
        Node seat = new Node("Seat-" + r + "-" + c);

        // Plush red outer cushion
        Geometry cushion = new Geometry("Cushion", new Box(0.32f, 0.09f, 0.28f));
        cushion.setMaterial(redMat);
        cushion.setLocalTranslation(0, 0.14f, 0);
        seat.attachChild(cushion);

        // Recessed dark brown/charcoal woven center cushion panel
        Geometry centerCushion = new Geometry("CenterCushion", new Box(0.20f, 0.095f, 0.22f));
        centerCushion.setMaterial(centerMat);
        centerCushion.setLocalTranslation(0, 0.145f, -0.02f);
        seat.attachChild(centerCushion);

        // Angled plush red backrest
        Node backGroup = new Node("BackGroup");
        backGroup.setLocalTranslation(0, 0.44f, 0.24f);
        backGroup.setLocalRotation(new Quaternion().fromAngleAxis(0.16f, Vector3f.UNIT_X));

        Geometry backrest = new Geometry("Backrest", new Box(0.31f, 0.34f, 0.07f));
        backrest.setMaterial(redMat);
        backGroup.attachChild(backrest);

        // Recessed dark charcoal center backrest panel
        Geometry centerBack = new Geometry("CenterBack", new Box(0.19f, 0.26f, 0.075f));
        centerBack.setMaterial(centerMat);
        centerBack.setLocalTranslation(0, -0.02f, -0.005f);
        backGroup.attachChild(centerBack);

        // Contoured headrest
        Geometry headrest = new Geometry("Headrest", new Box(0.24f, 0.11f, 0.08f));
        headrest.setMaterial(redMat);
        headrest.setLocalTranslation(0, 0.39f, -0.01f);
        backGroup.attachChild(headrest);

        seat.attachChild(backGroup);

        // Matte black armrests with integrated cup holders
        for (int side : new int[]{-1, 1}) {
            Geometry arm = new Geometry("Arm-" + side, new Box(0.05f, 0.04f, 0.26f));
            arm.setMaterial(blackMat);
            arm.setLocalTranslation(side * 0.36f, 0.30f, 0.02f);
            seat.attachChild(arm);

            Geometry cupHolder = new Geometry("Cup-" + side, new Cylinder(12, 12, 0.042f, 0.05f, true));
            cupHolder.setMaterial(blackMat);
            cupHolder.setLocalRotation(new Quaternion().fromAngleAxis(FastMath.HALF_PI, Vector3f.UNIT_X));
            cupHolder.setLocalTranslation(side * 0.36f, 0.31f, -0.22f);
            seat.attachChild(cupHolder);
        }

        return seat;
    }

    private Material createLitMat(ColorRGBA color, float roughness) {
        Material mat = new Material(assetManager, "Common/MatDefs/Light/Lighting.j3md");
        mat.setBoolean("UseMaterialColors", true);
        mat.setColor("Diffuse", color);
        mat.setColor("Ambient", color.mult(0.45f));
        mat.setColor("Specular", ColorRGBA.White.mult(1.0f - roughness));
        mat.setFloat("Shininess", Math.max(4f, (1.0f - roughness) * 64f));
        return mat;
    }
}
