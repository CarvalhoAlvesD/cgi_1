#version 300 es

// The corners of the quad are already in clip space, so they pass straight
// through.

in vec2 a_position;

<<<<<<< HEAD
uniform vec2 u_center;
uniform float u_scale;
uniform float u_world_half_width;

=======
>>>>>>> cf1b420b3f4ce265c2bb6ef91e0d616e9bed965e
out vec2 v_position;



void main() {
    v_position = a_position;
    gl_Position = vec4((a_position.xy - u_center) / (u_scale * u_world_half_width), 0.0, 1.0);
    gl_PointSize = 8.0;
}
