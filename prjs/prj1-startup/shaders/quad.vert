#version 300 es

in vec2 a_position;

uniform vec2 u_center;
uniform float u_scale;
uniform float u_world_half_width;

out vec2 v_position;

void main() {
    // The quad must always cover the entire viewport.
    gl_Position = vec4(a_position, 0.0, 1.0);

    // Convert the current screen position into world coordinates.
    v_position = u_center +
                 a_position * (u_scale * u_world_half_width);
}

/*
#version 300 es

// The corners of the quad are already in clip space, so they pass straight
// through.

in vec2 a_position;

uniform vec2 u_center;
uniform float u_scale;
uniform float u_world_half_width;

out vec2 v_position;



void main() {
    v_position = a_position;
    gl_Position = vec4((a_position.xy - u_center) / (u_scale * u_world_half_width), 0.0, 1.0);
    gl_PointSize = 20.0;
}
*/