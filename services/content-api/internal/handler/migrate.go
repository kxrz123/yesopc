package handler

import (
	"context"
	"database/sql"
	_ "embed"
	"fmt"
	"strings"
)

//go:embed schema.sql
var schemaSQL string

//go:embed community.sql
var communitySQL string

//go:embed admin.sql
var adminSQL string

func splitSQLStatements(src string) []string {
	var out []string
	var b strings.Builder
	inSingle := false
	inDollar := false
	for i := 0; i < len(src); i++ {
		if !inSingle && i+1 < len(src) && src[i] == '$' && src[i+1] == '$' {
			inDollar = !inDollar
			b.WriteString("$$")
			i++
			continue
		}
		c := src[i]
		if !inSingle && !inDollar && c == '-' && i+1 < len(src) && src[i+1] == '-' {
			for i < len(src) && src[i] != '\n' {
				i++
			}
			continue
		}
		if !inDollar && c == '\'' {
			inSingle = !inSingle
			b.WriteByte(c)
			continue
		}
		if c == ';' && !inSingle && !inDollar {
			stmt := strings.TrimSpace(b.String())
			if stmt != "" {
				out = append(out, stmt)
			}
			b.Reset()
			continue
		}
		b.WriteByte(c)
	}
	if stmt := strings.TrimSpace(b.String()); stmt != "" {
		out = append(out, stmt)
	}
	return out
}

func execSQLScript(db *sql.DB, label, src string) error {
	ctx := context.Background()
	for i, stmt := range splitSQLStatements(src) {
		lower := strings.ToLower(stmt)
		if strings.HasPrefix(lower, "create extension") {
			continue
		}
		if _, err := db.ExecContext(ctx, stmt); err != nil {
			return fmt.Errorf("%s失败（语句 %d）: %w", label, i+1, err)
		}
	}
	return nil
}

// MigrateCommunity applies idempotent base + community schema updates.
func MigrateCommunity(db *sql.DB) error {
	if err := execSQLScript(db, "基础库表迁移", schemaSQL); err != nil {
		return err
	}
	if err := execSQLScript(db, "社区库表迁移", communitySQL); err != nil {
		return err
	}
	if err := execSQLScript(db, "管理后台库表迁移", adminSQL); err != nil {
		return err
	}
	return nil
}
