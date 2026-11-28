package main

import (
	"strings"
	"testing"

	"github.com/dreamsofcode-io/testcontainers/repository"
)

func TestDecodeSpell(t *testing.T) {
	tests := []struct {
		name string
		body string
		want repository.CreateData
	}{
		{"valid", `{"name":" Spark ","damage":0,"mana":3}`, repository.CreateData{Name: "Spark", Mana: 3}},
		{"empty name", `{"name":" ","damage":2,"mana":3}`, repository.CreateData{}},
		{"negative damage", `{"name":"Spark","damage":-1,"mana":3}`, repository.CreateData{}},
		{"missing mana", `{"name":"Spark","damage":2}`, repository.CreateData{}},
		{"overflowing mana", `{"name":"Spark","damage":2,"mana":2147483648}`, repository.CreateData{}},
		{"trailing JSON", `{"name":"Spark","damage":2,"mana":3}{}`, repository.CreateData{}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := decodeSpell(strings.NewReader(tt.body))
			if tt.want == (repository.CreateData{}) {
				if err == nil {
					t.Fatal("expected validation error")
				}
				return
			}
			if err != nil || got != tt.want {
				t.Fatalf("decodeSpell = (%+v, %v), want %+v", got, err, tt.want)
			}
		})
	}
}
