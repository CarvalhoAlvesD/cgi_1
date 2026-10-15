#version 300 es

in vec2 a_position;

uniform vec2 u_center;
uniform float u_scale;
uniform float u_world_half_width;

void main() {
    gl_Position = vec4(
        (a_position - u_center) /
        (u_world_half_width * u_scale),
        0.0,
        1.0
    );

    gl_PointSize = 10.0  ;
}
