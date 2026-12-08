package com.cineverse.jme3;

import com.jme3.input.FlyByCamera;
import com.jme3.math.Vector3f;
import com.jme3.renderer.Camera;

/**
 * Positions the camera in the lower-right foreground looking diagonally across the red rows
 * toward the upper-left acoustic ring wall and rising tiers, with WASD + mouse-look controls.
 */
public class CameraRig {

    public void setup(Camera cam, FlyByCamera flyCam) {
        cam.setLocation(new Vector3f(7.8f, 2.3f, 2.2f));
        cam.lookAt(new Vector3f(-5.5f, 5.2f, 10.5f), Vector3f.UNIT_Y);

        flyCam.setMoveSpeed(7.5f);
        flyCam.setRotationSpeed(2.0f);
        flyCam.setEnabled(true);
    }
}
