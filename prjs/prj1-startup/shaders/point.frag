#version 300 es

precision highp float;

out vec4 color;

void main() {
    // Convert coordinates to the range [-1, 1].
    vec2 coord = 2.0 * gl_PointCoord - 1.0;

    // Calculate the distance from the center.
    float distance = length(coord);

    // Discard pixels outside the circle.
    if (distance > 1.0) {
        discard;
    }

    // Discard pixels inside the hollow center.
    if (distance < 0.7) {
        discard;
    }

    // Color the remaining pixels yellow.
    color = vec4(0.97f, 0.97f, 0.96f, 1.0f);
}
